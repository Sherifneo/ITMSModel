// Management reporting. Every figure below is a real aggregate query against
// live rows — no precomputed or seeded totals. Ticket reports reuse the same
// role-scoped visibility rule as /tickets so a report can never widen what a
// user is allowed to see.
import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth, httpError } from '../middleware.js';
import { DELAY_BUCKETS, dateRange } from '../rules.js';

export const reportsRouter = Router();
reportsRouter.use(requireAuth);

// Mirrors scopeWhere() in routes/tickets.js.
function ticketScope(user) {
  switch (user.role) {
    case 'staff': return ['t.requester_id = ?', [user.id]];
    case 'dept_head': return ['(t.dept_code = ? OR t.requester_id = ?)', [user.dept_code, user.id]];
    case 'agent': return ['(t.section_code = ? OR t.assignee_id = ? OR t.requester_id = ?)', [user.section_code, user.id, user.id]];
    default: return ['1=1', []];
  }
}

// Projects carry no per-row ACL; staff see their own department's portfolio,
// governance roles see everything.
function projectScope(user) {
  if (['admin', 'auditor', 'ict_manager', 'section_manager'].includes(user.role)) return ['1=1', []];
  return ['(p.dept_code = ? OR p.owner_id = ?)', [user.dept_code, user.id]];
}

function windowDays(req) {
  const d = Number(req.query.days);
  return Number.isFinite(d) && d > 0 && d <= 365 ? Math.floor(d) : 90;
}

// Reporting period (rolling `days` or explicit from/to) resolves in rules.js
// alongside the other pure helpers.
const rangeFor = (req, col) => dateRange(req.query, col);

// 1. SLA compliance: resolved-within-target rate over the window, plus the
// weekly trend that drives the dashboard line chart.
reportsRouter.get('/sla-compliance', async (req, res, next) => {
  try {
    const [where, params] = ticketScope(req.user);
    const days = windowDays(req);
    const [[summary]] = await pool.query(
      `SELECT
         COUNT(*) AS total,
         SUM(t.resolved_at IS NOT NULL) AS resolved,
         SUM(t.resolved_at IS NOT NULL AND t.resolved_at <= t.resolution_due) AS met,
         SUM(t.resolved_at IS NOT NULL AND t.resolved_at > t.resolution_due) AS breached,
         SUM(t.resolved_at IS NULL AND t.resolution_due < NOW()
             AND t.status NOT IN ('resolved','closed')) AS open_breached,
         SUM(t.first_response_at IS NOT NULL AND t.first_response_at <= t.response_due) AS response_met,
         SUM(t.first_response_at IS NOT NULL) AS responded
       FROM tickets t
       WHERE ${where} AND t.created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)`, [...params, days]);

    const [byPriority] = await pool.query(
      `SELECT t.priority,
         COUNT(*) AS total,
         SUM(t.resolved_at IS NOT NULL AND t.resolved_at <= t.resolution_due) AS met,
         SUM(t.resolved_at IS NOT NULL AND t.resolved_at > t.resolution_due) AS breached
       FROM tickets t
       WHERE ${where} AND t.created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
       GROUP BY t.priority ORDER BY t.priority`, [...params, days]);

    const [trend] = await pool.query(
      `SELECT DATE_FORMAT(t.created_at, '%x-W%v') AS period,
         COUNT(*) AS total,
         SUM(t.resolved_at IS NOT NULL AND t.resolved_at <= t.resolution_due) AS met
       FROM tickets t
       WHERE ${where} AND t.created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)
       GROUP BY period ORDER BY MIN(t.created_at)`, [...params, days]);

    res.json({ days, summary, byPriority, trend });
  } catch (e) { next(e); }
});

// 2. Ticket volume by category / section / priority, plus a monthly series.
reportsRouter.get('/ticket-volume', async (req, res, next) => {
  try {
    const [where, params] = ticketScope(req.user);
    const days = windowDays(req);
    const scoped = `${where} AND t.created_at >= DATE_SUB(NOW(), INTERVAL ? DAY)`;

    const [byCategory] = await pool.query(
      `SELECT t.category_code AS code, c.name_en, c.name_ar, COUNT(*) AS total,
         SUM(t.status NOT IN ('resolved','closed')) AS open_count
       FROM tickets t LEFT JOIN service_categories c ON c.code = t.category_code
       WHERE ${scoped} GROUP BY t.category_code, c.name_en, c.name_ar
       ORDER BY total DESC`, [...params, days]);

    const [bySection] = await pool.query(
      `SELECT t.section_code AS code, s.name_en, s.name_ar, COUNT(*) AS total,
         SUM(t.status NOT IN ('resolved','closed')) AS open_count
       FROM tickets t LEFT JOIN sections s ON s.code = t.section_code
       WHERE ${scoped} GROUP BY t.section_code, s.name_en, s.name_ar
       ORDER BY total DESC`, [...params, days]);

    const [byPriority] = await pool.query(
      `SELECT t.priority AS code, COUNT(*) AS total
       FROM tickets t WHERE ${scoped} GROUP BY t.priority ORDER BY t.priority`, [...params, days]);

    const [byType] = await pool.query(
      `SELECT t.request_type AS code, COUNT(*) AS total
       FROM tickets t WHERE ${scoped} GROUP BY t.request_type`, [...params, days]);

    const [overTime] = await pool.query(
      `SELECT DATE_FORMAT(t.created_at, '%Y-%m') AS period, COUNT(*) AS total,
         SUM(t.request_type = 'incident') AS incidents,
         SUM(t.request_type = 'service_request') AS requests
       FROM tickets t WHERE ${scoped}
       GROUP BY period ORDER BY period`, [...params, days]);

    res.json({ days, byCategory, bySection, byPriority, byType, overTime });
  } catch (e) { next(e); }
});

// 3. Portfolio health: status/health mix and per-department rollup, computed
// with the same rules the UI uses (escalation ⇒ red, delayed ⇒ amber, …).
reportsRouter.get('/portfolio-health', async (req, res, next) => {
  try {
    const [where, params] = projectScope(req.user);
    const [rows] = await pool.query(
      `SELECT p.id, p.code, p.name_en, p.name_ar, p.dept_code, p.program, p.status,
         p.completion, p.priority, p.is_delayed, p.planned_start,
         (SELECT COUNT(*) FROM project_escalations e WHERE e.project_id = p.id AND e.state = 'open') AS open_escalations,
         (SELECT COUNT(*) FROM project_tasks tk WHERE tk.project_id = p.id) AS task_count,
         (SELECT COUNT(*) FROM project_tasks tk
           WHERE tk.project_id = p.id AND tk.col <> 'done'
             AND tk.due_date IS NOT NULL AND tk.due_date < CURDATE()) AS overdue_tasks
       FROM projects p WHERE ${where} ORDER BY p.is_delayed DESC, p.priority`, params);

    const health = (p) => {
      if (p.status === 'completed') return 'green';
      if (p.status === 'suspended' || p.status === 'not_started') return 'grey';
      if (p.open_escalations > 0) return 'red';
      if (p.is_delayed && ['critical', 'high'].includes(p.priority) && p.completion < 60) return 'red';
      if (p.is_delayed) return 'amber';
      return 'green';
    };

    const byHealth = { green: 0, amber: 0, red: 0, grey: 0 };
    const byStatus = {};
    const byDept = {};
    for (const p of rows) {
      byHealth[health(p)] += 1;
      byStatus[p.status] = (byStatus[p.status] || 0) + 1;
      const d = (byDept[p.dept_code] ||= { dept_code: p.dept_code, total: 0, delayed: 0, escalated: 0, completion_sum: 0 });
      d.total += 1;
      if (p.is_delayed) d.delayed += 1;
      if (p.open_escalations > 0) d.escalated += 1;
      d.completion_sum += p.completion;
    }

    res.json({
      total: rows.length,
      byHealth,
      byStatus,
      byDept: Object.values(byDept).map((d) => ({
        dept_code: d.dept_code, total: d.total, delayed: d.delayed, escalated: d.escalated,
        avg_completion: d.total ? Math.round(d.completion_sum / d.total) : 0,
      })),
      overdueTasks: rows.reduce((s, p) => s + Number(p.overdue_tasks || 0), 0),
      projects: rows.map((p) => ({ ...p, health: health(p) })),
    });
  } catch (e) { next(e); }
});

// 4. Delay aging: days since planned start for delayed, non-completed
// projects, bucketed the way the PMO reports it.
reportsRouter.get('/delay-aging', async (req, res, next) => {
  try {
    const [where, params] = projectScope(req.user);
    const [rows] = await pool.query(
      `SELECT
         CASE
           WHEN DATEDIFF(CURDATE(), COALESCE(p.planned_start, DATE(p.created_at))) <= 7  THEN '${DELAY_BUCKETS[0]}'
           WHEN DATEDIFF(CURDATE(), COALESCE(p.planned_start, DATE(p.created_at))) <= 30 THEN '${DELAY_BUCKETS[1]}'
           WHEN DATEDIFF(CURDATE(), COALESCE(p.planned_start, DATE(p.created_at))) <= 60 THEN '${DELAY_BUCKETS[2]}'
           WHEN DATEDIFF(CURDATE(), COALESCE(p.planned_start, DATE(p.created_at))) <= 90 THEN '${DELAY_BUCKETS[3]}'
           ELSE '${DELAY_BUCKETS[4]}'
         END AS bucket,
         COUNT(*) AS total
       FROM projects p
       WHERE ${where} AND p.is_delayed = 1 AND p.status <> 'completed'
       GROUP BY bucket`, params);

    const counts = Object.fromEntries(rows.map((r) => [r.bucket, Number(r.total)]));
    res.json({ buckets: DELAY_BUCKETS.map((label) => ({ label, value: counts[label] || 0 })) });
  } catch (e) { next(e); }
});

// Roles that get a genuine cross-user rollup. `staff` is deliberately absent:
// ticketScope() would narrow their result to their own row anyway, so serving
// them a "per-user league table" of one would misrepresent what it shows.
const CROSS_USER_ROLES = ['admin', 'auditor', 'ict_manager', 'section_manager', 'dept_head', 'agent'];

// 5. Tickets solved per user. Grouped by assignee — the person who worked the
// ticket — and scoped by the same visibility rule as /tickets, so this can
// never widen what the caller is allowed to see.
reportsRouter.get('/tickets-by-user', async (req, res, next) => {
  try {
    if (!CROSS_USER_ROLES.includes(req.user.role)) {
      return next(httpError(403, 'not permitted to view per-user reports'));
    }
    const [where, params] = ticketScope(req.user);
    const range = rangeFor(req, 't.created_at');
    const args = [...params, ...range.params];

    // Only tickets that actually have an assignee are per-user rows; the
    // unassigned remainder is reported separately so the totals reconcile.
    const [rows] = await pool.query(
      `SELECT
         u.id AS user_id, u.name_en, u.name_ar, u.role, u.dept_code, u.section_code,
         COUNT(*) AS assigned,
         SUM(t.resolved_at IS NOT NULL) AS resolved,
         SUM(t.status = 'closed') AS closed,
         SUM(t.status NOT IN ('resolved','closed')) AS open_count,
         SUM(t.resolved_at IS NOT NULL AND t.resolved_at <= t.resolution_due) AS met,
         SUM(t.resolved_at IS NOT NULL AND t.resolved_at > t.resolution_due) AS breached,
         ROUND(AVG(CASE WHEN t.resolved_at IS NOT NULL
                   THEN TIMESTAMPDIFF(HOUR, t.created_at, t.resolved_at) END), 1) AS avg_resolution_hours
       FROM tickets t
       JOIN users u ON u.id = t.assignee_id
       WHERE ${where} AND ${range.sql}
       GROUP BY u.id, u.name_en, u.name_ar, u.role, u.dept_code, u.section_code
       ORDER BY resolved DESC, assigned DESC`, args);

    const [[totals]] = await pool.query(
      `SELECT
         COUNT(*) AS total,
         SUM(t.assignee_id IS NULL) AS unassigned,
         SUM(t.resolved_at IS NOT NULL) AS resolved,
         SUM(t.status = 'closed') AS closed,
         COUNT(DISTINCT t.assignee_id) AS contributors
       FROM tickets t
       WHERE ${where} AND ${range.sql}`, args);

    res.json({
      range: { mode: range.mode, days: range.days, from: range.from, to: range.to },
      totals,
      rows,
    });
  } catch (e) { next(e); }
});

// 6. Project work per user. Tasks are the unit of assignment; projects owned
// is reported alongside so a manager who owns projects without holding tasks
// still appears. Both halves respect projectScope().
reportsRouter.get('/projects-by-user', async (req, res, next) => {
  try {
    if (!CROSS_USER_ROLES.includes(req.user.role)) {
      return next(httpError(403, 'not permitted to view per-user reports'));
    }
    const [where, params] = projectScope(req.user);
    // project_tasks carries no completion timestamp, so the period filter runs
    // on the task's creation date — the only real date column available. Any
    // "completed in window" figure would be invented, so none is reported.
    const range = rangeFor(req, 'tk.created_at');
    const args = [...params, ...range.params];

    const [rows] = await pool.query(
      `SELECT
         u.id AS user_id, u.name_en, u.name_ar, u.role, u.dept_code, u.section_code,
         COUNT(*) AS tasks_assigned,
         SUM(tk.col = 'done') AS tasks_done,
         SUM(tk.col <> 'done') AS tasks_open,
         SUM(tk.col <> 'done' AND tk.due_date IS NOT NULL AND tk.due_date < CURDATE()) AS tasks_overdue,
         COUNT(DISTINCT tk.project_id) AS projects_involved,
         COUNT(DISTINCT CASE WHEN p.owner_id = u.id THEN p.id END) AS projects_owned
       FROM project_tasks tk
       JOIN projects p ON p.id = tk.project_id
       JOIN users u ON u.id = tk.assignee_id
       WHERE ${where} AND ${range.sql}
       GROUP BY u.id, u.name_en, u.name_ar, u.role, u.dept_code, u.section_code
       ORDER BY tasks_done DESC, tasks_assigned DESC`, args);

    const [[totals]] = await pool.query(
      `SELECT
         COUNT(*) AS total,
         SUM(tk.assignee_id IS NULL) AS unassigned,
         SUM(tk.col = 'done') AS tasks_done,
         SUM(tk.col <> 'done' AND tk.due_date IS NOT NULL AND tk.due_date < CURDATE()) AS tasks_overdue,
         COUNT(DISTINCT tk.assignee_id) AS contributors
       FROM project_tasks tk
       JOIN projects p ON p.id = tk.project_id
       WHERE ${where} AND ${range.sql}`, args);

    res.json({
      range: { mode: range.mode, days: range.days, from: range.from, to: range.to },
      totals,
      rows,
    });
  } catch (e) { next(e); }
});

reportsRouter.get('/', (_req, _res, next) => next(httpError(404, 'choose a report')));
