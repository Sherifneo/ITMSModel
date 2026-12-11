// Admin-managed ticket-workflow config: SLA response/resolution hours per
// priority, and the Impact x Urgency -> Priority matrix. Reads are open to
// any authenticated user (the Admin screen and any future ticket-creation
// preview need these); writes are admin-only and immediately reload the
// in-memory tables rules.js's slaDates()/PRIORITY_MATRIX read from, so an
// edit takes effect for the very next ticket without a restart.
import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth, requireRole, audit, httpError } from '../middleware.js';
import { loadSlaTable, loadPriorityMatrix, loadEscalationLevels } from '../rules.js';

export const slaRouter = Router();
slaRouter.use(requireAuth);

const PRIORITIES = ['P1', 'P2', 'P3', 'P4'];
const CLOCKS = ['24x7', 'business'];
const ESCALATION_ROLES = ['section_manager', 'dept_head', 'ict_manager', 'admin'];

slaRouter.get('/sla', async (_req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT * FROM sla_definitions ORDER BY priority');
    res.json({ sla: rows });
  } catch (e) { next(e); }
});

slaRouter.put('/sla/:priority', requireRole('admin'), async (req, res, next) => {
  try {
    const priority = req.params.priority;
    if (!PRIORITIES.includes(priority)) throw httpError(400, 'invalid priority');
    const { responseHours, resolutionHours, clock } = req.body || {};
    const [[row]] = await pool.query('SELECT * FROM sla_definitions WHERE priority = ?', [priority]);
    if (!row) throw httpError(404, 'sla definition not found');

    const next_ = {
      response_hours: responseHours !== undefined ? Number(responseHours) : Number(row.response_hours),
      resolution_hours: resolutionHours !== undefined ? Number(resolutionHours) : Number(row.resolution_hours),
      clock: clock !== undefined ? clock : row.clock,
    };
    if (!(next_.response_hours > 0) || !(next_.resolution_hours > 0)) {
      throw httpError(400, 'response and resolution hours must be positive numbers');
    }
    if (!CLOCKS.includes(next_.clock)) throw httpError(400, 'invalid clock');

    await pool.query('UPDATE sla_definitions SET response_hours = ?, resolution_hours = ?, clock = ? WHERE priority = ?',
      [next_.response_hours, next_.resolution_hours, next_.clock, priority]);
    await audit(req.user.id, 'sla_definition', priority, 'updated',
      { response_hours: row.response_hours, resolution_hours: row.resolution_hours, clock: row.clock }, next_, req.ip);
    await loadSlaTable(pool);

    const [[updated]] = await pool.query('SELECT * FROM sla_definitions WHERE priority = ?', [priority]);
    res.json({ sla: updated });
  } catch (e) { next(e); }
});

slaRouter.get('/priority-matrix', async (_req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT * FROM priority_matrix ORDER BY impact, urgency');
    res.json({ priorityMatrix: rows });
  } catch (e) { next(e); }
});

slaRouter.put('/priority-matrix/:impact/:urgency', requireRole('admin'), async (req, res, next) => {
  try {
    const impact = Number(req.params.impact);
    const urgency = Number(req.params.urgency);
    if (![1, 2, 3].includes(impact) || ![1, 2, 3].includes(urgency)) throw httpError(400, 'invalid impact/urgency');
    const { priority } = req.body || {};
    if (!PRIORITIES.includes(priority)) throw httpError(400, 'invalid priority');

    const [[row]] = await pool.query('SELECT * FROM priority_matrix WHERE impact = ? AND urgency = ?', [impact, urgency]);
    if (!row) throw httpError(404, 'priority matrix cell not found');

    await pool.query('UPDATE priority_matrix SET priority = ? WHERE impact = ? AND urgency = ?', [priority, impact, urgency]);
    await audit(req.user.id, 'priority_matrix', `${impact}-${urgency}`, 'updated', { priority: row.priority }, { priority }, req.ip);
    await loadPriorityMatrix(pool);

    res.json({ priorityMatrix: { impact, urgency, priority } });
  } catch (e) { next(e); }
});

slaRouter.get('/escalation-levels', async (_req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT * FROM escalation_levels ORDER BY level');
    res.json({ escalationLevels: rows });
  } catch (e) { next(e); }
});

slaRouter.put('/escalation-levels/:level', requireRole('admin'), async (req, res, next) => {
  try {
    const level = Number(req.params.level);
    if (!Number.isInteger(level) || level < 1) throw httpError(400, 'invalid level');
    const { role, hoursBeforeNextLevel } = req.body || {};
    const [[row]] = await pool.query('SELECT * FROM escalation_levels WHERE level = ?', [level]);
    if (!row) throw httpError(404, 'escalation level not found');

    const next_ = {
      role: role !== undefined ? role : row.role,
      hours_before_next_level: hoursBeforeNextLevel !== undefined
        ? (hoursBeforeNextLevel === null ? null : Number(hoursBeforeNextLevel))
        : row.hours_before_next_level,
    };
    if (!ESCALATION_ROLES.includes(next_.role)) throw httpError(400, 'invalid role');
    if (next_.hours_before_next_level != null && !(next_.hours_before_next_level > 0)) {
      throw httpError(400, 'hoursBeforeNextLevel must be a positive number or null (terminal level)');
    }

    await pool.query('UPDATE escalation_levels SET role = ?, hours_before_next_level = ? WHERE level = ?',
      [next_.role, next_.hours_before_next_level, level]);
    await audit(req.user.id, 'escalation_level', level, 'updated',
      { role: row.role, hours_before_next_level: row.hours_before_next_level }, next_, req.ip);
    await loadEscalationLevels(pool);

    const [[updated]] = await pool.query('SELECT * FROM escalation_levels WHERE level = ?', [level]);
    res.json({ escalationLevel: updated });
  } catch (e) { next(e); }
});
