import { Router } from 'express';
import { createReadStream } from 'node:fs';
import { mkdir, unlink } from 'node:fs/promises';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import multer from 'multer';
import { pool, tx } from '../db.js';
import { config } from '../config.js';
import { requireAuth, audit, notify, httpError } from '../middleware.js';
import {
  clampPriority, slaDates, canTransition, canWorkTicket, ticketNumber,
  canOverridePriority, MAX_ATTACHMENT_BYTES, isAllowedAttachment, safeFileName,
  canLinkDependency, isWaitingStatus, canClaimCrossDept, breachedSlaFields,
  slaFieldState, ESCALATION_LEVELS,
} from '../rules.js';
import { buildTicketApprovalChain } from '../workforce.js';

export const ticketsRouter = Router();
ticketsRouter.use(requireAuth);

// Attachments are streamed to disk under config.uploadDir (outside the
// per-deploy folder) with a random opaque name; the original file name is
// preserved in the DB row and re-applied on download.
const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      mkdir(config.uploadDir, { recursive: true })
        .then(() => cb(null, config.uploadDir)).catch(cb);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(safeFileName(file.originalname)).slice(0, 12);
      cb(null, `${Date.now()}-${randomBytes(8).toString('hex')}${ext}`);
    },
  }),
  limits: { fileSize: MAX_ATTACHMENT_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!isAllowedAttachment(file.mimetype)) return cb(httpError(400, 'file type not allowed'));
    cb(null, true);
  },
});

// Role-scoped visibility (spec §88): staff see own; dept heads their dept;
// agents their section; admin/auditor everything.
function scopeWhere(user) {
  switch (user.role) {
    case 'staff': return ['t.requester_id = ?', [user.id]];
    case 'dept_head': return ['(t.dept_code = ? OR t.requester_id = ?)', [user.dept_code, user.id]];
    case 'agent': return ['(t.section_code = ? OR t.assignee_id = ? OR t.requester_id = ?)', [user.section_code, user.id, user.id]];
    default: return ['1=1', []];
  }
}

ticketsRouter.get('/', async (req, res, next) => {
  try {
    const [where, params] = scopeWhere(req.user);
    const filters = [];
    for (const [key, col] of [['status', 't.status'], ['section', 't.section_code'], ['priority', 't.priority'], ['category', 't.category_code']]) {
      if (req.query[key]) { filters.push(`${col} = ?`); params.push(req.query[key]); }
    }
    const limit = Math.min(Number(req.query.limit) || 100, 500);
    const [rows] = await pool.query(
      `SELECT t.*, u.name_en AS requester_name, a.name_en AS assignee_name,
         ast.asset_tag AS asset_tag, ci.name AS ci_name,
         (SELECT ap_u.name_en FROM approvals ap JOIN users ap_u ON ap_u.id = ap.approver_id
          WHERE ap.kind = 'ticket' AND ap.entity_id = t.id AND ap.state = 'pending'
          ORDER BY ap.sequence_order LIMIT 1) AS pending_approver_name
       FROM tickets t JOIN users u ON u.id = t.requester_id
       LEFT JOIN users a ON a.id = t.assignee_id
       LEFT JOIN assets ast ON ast.id = t.asset_id
       LEFT JOIN configuration_items ci ON ci.id = t.ci_id
       WHERE ${where}${filters.length ? ' AND ' + filters.join(' AND ') : ''}
       ORDER BY t.created_at DESC LIMIT ?`, [...params, limit]);
    // Server-computed multi-state SLA (on_track/at_risk/breached/paused/
    // completed), pause-aware — the single source of truth so the list,
    // detail, and any report never disagree with each other the way two
    // independently-computed client heuristics could.
    const now = Date.now();
    for (const t of rows) {
      t.sla_response_state = slaFieldState(t, 'response', now);
      t.sla_resolution_state = slaFieldState(t, 'resolution', now);
    }
    res.json({ tickets: rows });
  } catch (e) { next(e); }
});

ticketsRouter.get('/:id', async (req, res, next) => {
  try {
    const [where, params] = scopeWhere(req.user);
    const [rows] = await pool.query(
      `SELECT t.*, ast.asset_tag AS asset_tag, ci.name AS ci_name
       FROM tickets t
       LEFT JOIN assets ast ON ast.id = t.asset_id
       LEFT JOIN configuration_items ci ON ci.id = t.ci_id
       WHERE t.id = ? AND ${where}`, [req.params.id, ...params]);
    const ticket = rows[0];
    if (!ticket) throw httpError(404, 'ticket not found');
    ticket.sla_response_state = slaFieldState(ticket, 'response');
    ticket.sla_resolution_state = slaFieldState(ticket, 'resolution');
    const internalOk = ['admin', 'agent', 'section_manager', 'ict_manager'].includes(req.user.role);
    const [comments] = await pool.query(
      `SELECT c.*, u.name_en AS author_name FROM ticket_comments c JOIN users u ON u.id = c.author_id
       WHERE c.ticket_id = ?${internalOk ? '' : ' AND c.internal = 0'} ORDER BY c.created_at`, [ticket.id]);
    const [history] = await pool.query(
      `SELECT h.*, u.name_en AS actor_name FROM ticket_history h LEFT JOIN users u ON u.id = h.actor_id
       WHERE h.ticket_id = ? ORDER BY h.created_at`, [ticket.id]);
    const [attachments] = await pool.query(
      'SELECT id, file_name, mime_type, size_bytes, uploader_id, created_at FROM ticket_attachments WHERE ticket_id = ?', [ticket.id]);
    const [approvals] = await pool.query(
      "SELECT * FROM approvals WHERE kind IN ('ticket','reassignment','dept_claim') AND entity_id = ? ORDER BY sequence_order, created_at", [ticket.id]);
    const [children] = await pool.query(
      'SELECT id, number, status, section_code FROM tickets WHERE parent_ticket_id = ? ORDER BY created_at', [ticket.id]);
    const [[escalation]] = await pool.query(
      "SELECT severity, level FROM ticket_escalations WHERE ticket_id = ? AND state = 'open' ORDER BY level DESC, created_at LIMIT 1", [ticket.id]);
    const [dependencies] = await pool.query(
      'SELECT * FROM ticket_dependencies WHERE ticket_id = ? ORDER BY created_at', [ticket.id]);
    if (dependencies.length) {
      const [depComments] = await pool.query(
        `SELECT * FROM ticket_dependency_comments WHERE dependency_id IN (?) ORDER BY created_at`,
        [dependencies.map((d) => d.id)]);
      for (const d of dependencies) d.comments = depComments.filter((c) => c.dependency_id === d.id);
    }
    res.json({ ticket, comments, history, attachments, approvals, children, escalation: escalation || null, dependencies });
  } catch (e) { next(e); }
});

// Read-only preview of what POST / would create for this requester +
// subcategory, WITHOUT creating anything. Calls the exact same chain
// builder as POST / below (buildTicketApprovalChain) — this is the
// guarantee that what a requester sees before submitting always matches
// what actually gets created; the two paths must never diverge.
ticketsRouter.get('/approval-preview', async (req, res, next) => {
  try {
    const { subcategory } = req.query;
    if (!subcategory) throw httpError(400, 'subcategory required');
    const result = await buildTicketApprovalChain({ subcategoryCode: subcategory });
    res.json(result);
  } catch (e) { next(e); }
});

ticketsRouter.post('/', async (req, res, next) => {
  try {
    const { title, description, requestType, category, subcategory, priority, linkedProjectId, customFields, assetId, ciId } = req.body || {};
    if (!title?.trim() || !description?.trim()) throw httpError(400, 'title and description required');
    if (!['incident', 'service_request', 'access_request'].includes(requestType)) throw httpError(400, 'invalid request type');

    const [[sub]] = await pool.query(
      `SELECT s.*, c.section_code, sec.dept_code FROM service_subcategories s
       JOIN service_categories c ON c.code = s.category_code
       JOIN sections sec ON sec.code = c.section_code
       WHERE s.code = ? AND s.category_code = ? AND s.active = 1 AND c.active = 1`,
      [subcategory, category]);
    if (!sub) throw httpError(400, 'unknown service category');

    // Dynamic per-service fields: validate whatever this subcategory
    // actually defines (most define none, so fieldDefs is usually empty
    // and this is a no-op). Required fields must be present and
    // non-empty; unknown keys the client sent but the subcategory
    // doesn't define are silently dropped rather than stored, so a
    // stale/mismatched form submission can't smuggle in arbitrary data.
    const [fieldDefs] = await pool.query(
      'SELECT field_key, label_en, required FROM subcategory_fields WHERE subcategory_code = ?', [subcategory]);
    let storedCustomFields = null;
    if (fieldDefs.length) {
      const answers = customFields && typeof customFields === 'object' ? customFields : {};
      const clean = {};
      for (const f of fieldDefs) {
        const v = typeof answers[f.field_key] === 'string' ? answers[f.field_key].trim() : '';
        if (f.required && !v) throw httpError(400, `${f.label_en} is required`);
        if (v) clean[f.field_key] = v;
      }
      storedCustomFields = Object.keys(clean).length ? JSON.stringify(clean) : null;
    }

    // Optional: raise this ticket already tagged back to a project (e.g. a
    // project team member filing a support ticket for an issue they found).
    // Same "must be active" gate as promote-to-task, so a ticket never ends
    // up linked to a closed/deleted project.
    let linkedProject = null;
    if (linkedProjectId != null) {
      const [[proj]] = await pool.query(
        "SELECT id FROM projects WHERE id = ? AND status NOT IN ('completed','closed') AND deleted_at IS NULL", [linkedProjectId]);
      if (!proj) throw httpError(400, 'active project not found');
      linkedProject = proj.id;
    }

    // Optional asset/CI reference — purely informational, no ownership or
    // department gate (any requester may report an issue against any
    // known asset/CI, same as they can describe one in free text today).
    let linkedAsset = null;
    if (assetId != null) {
      const [[asset]] = await pool.query('SELECT id FROM assets WHERE id = ?', [assetId]);
      if (!asset) throw httpError(400, 'asset not found');
      linkedAsset = asset.id;
    }
    let linkedCi = null;
    if (ciId != null) {
      const [[ci]] = await pool.query('SELECT id FROM configuration_items WHERE id = ?', [ciId]);
      if (!ci) throw httpError(400, 'configuration item not found');
      linkedCi = ci.id;
    }

    const p = clampPriority(priority, req.user.role);
    const { responseDue, resolutionDue } = slaDates(p, Date.now());
    // Approval routing comes entirely from admin-configured chain steps
    // for this subcategory (see backend/src/workforce.js) — Workforce v2
    // has no manager/reporting-line data, so there is no automatic
    // "requester's manager" step.
    const { chain, needsApproval } = await buildTicketApprovalChain({ subcategoryCode: subcategory });

    const result = await tx(async (conn) => {
      const [[{ n }]] = await conn.query('SELECT COUNT(*) + 401 AS n FROM tickets');
      // Least-loaded agent of the routed section (auto-assignment engine).
      const [[agent]] = needsApproval ? [[null]] : await conn.query(
        `SELECT u.id FROM users u
         LEFT JOIN tickets t ON t.assignee_id = u.id AND t.status NOT IN ('resolved','closed')
         WHERE u.role = 'agent' AND u.section_code = ? AND u.active = 1
         GROUP BY u.id ORDER BY COUNT(t.id) ASC, u.id ASC LIMIT 1`, [sub.section_code]);
      const [ins] = await conn.query(
        `INSERT INTO tickets (number, request_type, category_code, subcategory_code, section_code,
           title, description, requester_id, dept_code, priority, status, assignee_id, response_due, resolution_due,
           linked_project_id, custom_fields, asset_id, ci_id)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [ticketNumber(n), requestType, category, subcategory, sub.section_code,
          title.trim(), description.trim(), req.user.id, sub.dept_code, p,
          needsApproval ? 'pending_approval' : 'new', agent?.id ?? null, responseDue, resolutionDue,
          linkedProject, storedCustomFields, linkedAsset, linkedCi]);
      const id = ins.insertId;
      await conn.query('INSERT INTO ticket_history (ticket_id, actor_id, event) VALUES (?,?,?)', [id, req.user.id, 'created']);
      if (agent) await conn.query('INSERT INTO ticket_history (ticket_id, actor_id, event, detail) VALUES (?,?,?,?)',
        [id, null, 'auto_assigned', `section ${sub.section_code}`]);
      if (needsApproval) {
        // Every chain step is inserted upfront as a snapshot — approver_id
        // is a concrete user id at this moment, so a later change to the
        // requester's Workforce reporting line never retroactively alters
        // an already-created ticket's approval chain. Only sequence_order=1
        // is actionable immediately; later steps wait (see
        // POST /approvals/:id/decide).
        for (const step of chain) {
          await conn.query(
            'INSERT INTO approvals (kind, entity_id, sequence_order, requested_by, approver_id, step_dept_code) VALUES (\'ticket\', ?, ?, ?, ?, ?)',
            [id, step.sequence_order, req.user.id, step.approver_id, step.dept_code]);
        }
      }
      return { id, number: ticketNumber(n), assignee: agent?.id ?? null, firstApprover: chain[0]?.approver_id ?? null };
    });

    await audit(req.user.id, 'ticket', result.id, 'created', null, { title, priority: p }, req.ip);
    if (result.assignee) await notify(result.assignee, `New ticket assigned: ${result.number}`, `تذكرة جديدة مسندة: ${result.number}`);
    if (result.firstApprover) await notify(result.firstApprover, `Approval needed: ${result.number}`, `الموافقة مطلوبة: ${result.number}`);
    res.status(201).json(result);
  } catch (e) { next(e); }
});

ticketsRouter.post('/:id/status', async (req, res, next) => {
  try {
    const { status, comment } = req.body || {};
    const [[ticket]] = await pool.query('SELECT * FROM tickets WHERE id = ?', [req.params.id]);
    if (!ticket) throw httpError(404, 'ticket not found');
    const isRequesterClose = ticket.requester_id === req.user.id && ticket.status === 'resolved';
    if (!canWorkTicket(req.user, ticket) && !isRequesterClose) throw httpError(403, 'outside your section');
    if (!canTransition(ticket.status, status)) throw httpError(400, `cannot move ${ticket.status} → ${status}`);
    // A dependency child ticket hands its work back to the parent on
    // resolve — the comment is what tells the parent's owner what was
    // actually done, so it's required here (unlike normal resolution,
    // where comments stay optional via POST /:id/comments).
    if (status === 'resolved' && ticket.parent_ticket_id && !comment?.trim()) {
      throw httpError(400, 'a comment is required when resolving a dependency ticket');
    }
    // SLA pause/resume: entering on_hold/waiting_user stops the clock;
    // leaving it credits the elapsed pause time back so breach checks
    // (breachedSlaFields/slaFieldState in rules.js) treat that time as
    // never having happened, without rewriting the original due dates.
    const wasWaiting = isWaitingStatus(ticket.status);
    const willWait = isWaitingStatus(status);
    let pauseSql = '';
    if (!wasWaiting && willWait) {
      pauseSql = 'sla_paused_at = NOW(),';
    } else if (wasWaiting && !willWait && ticket.sla_paused_at) {
      pauseSql = 'sla_paused_ms_total = sla_paused_ms_total + TIMESTAMPDIFF(MICROSECOND, sla_paused_at, NOW()) / 1000, sla_paused_at = NULL,';
    }

    const stamps = { resolved: 'resolved_at = NOW(),', closed: 'closed_at = NOW(),' }[status] || '';
    const reopen = ticket.status === 'resolved' && status === 'new' ? 'reopen_count = reopen_count + 1,' : '';
    await pool.query(`UPDATE tickets SET ${pauseSql} ${stamps} ${reopen} status = ? WHERE id = ?`, [status, ticket.id]);
    await pool.query('INSERT INTO ticket_history (ticket_id, actor_id, event, detail) VALUES (?,?,?,?)',
      [ticket.id, req.user.id, 'status', `${ticket.status} → ${status}`]);
    await audit(req.user.id, 'ticket', ticket.id, 'status', ticket.status, status, req.ip);

    if (status === 'resolved' && ticket.parent_ticket_id && comment?.trim()) {
      await pool.query('INSERT INTO ticket_comments (ticket_id, author_id, body, internal) VALUES (?,?,?,0)',
        [ticket.id, req.user.id, comment.trim()]);
    }

    // Dependency handback: a resolved child notifies + reopens a waiting parent.
    if (status === 'resolved' && ticket.parent_ticket_id) {
      const [[parent]] = await pool.query('SELECT * FROM tickets WHERE id = ?', [ticket.parent_ticket_id]);
      if (parent) {
        if (isWaitingStatus(parent.status)) {
          await pool.query("UPDATE tickets SET status = 'in_progress' WHERE id = ?", [parent.id]);
          await pool.query('INSERT INTO ticket_history (ticket_id, actor_id, event, detail) VALUES (?,?,?,?)',
            [parent.id, null, 'status', `${parent.status} → in_progress (dependency resolved)`]);
        }
        await pool.query('INSERT INTO ticket_history (ticket_id, actor_id, event, detail) VALUES (?,?,?,?)',
          [parent.id, req.user.id, 'dependency_resolved', ticket.number]);
        if (parent.assignee_id) {
          await notify(parent.assignee_id,
            `Dependency ${ticket.number} resolved — ${parent.number} is ready to continue`,
            `اكتمل الاعتماد ${ticket.number} — يمكن متابعة ${parent.number}`);
        }
      }
    }

    res.json({ ok: true });
  } catch (e) { next(e); }
});

ticketsRouter.post('/:id/comments', async (req, res, next) => {
  try {
    const { body, internal } = req.body || {};
    if (!body?.trim()) throw httpError(400, 'comment body required');
    const [[ticket]] = await pool.query('SELECT * FROM tickets WHERE id = ?', [req.params.id]);
    if (!ticket) throw httpError(404, 'ticket not found');
    if (ticket.status === 'closed') throw httpError(400, 'ticket is closed');
    const isInternal = internal && ['admin', 'agent'].includes(req.user.role) ? 1 : 0;
    await pool.query('INSERT INTO ticket_comments (ticket_id, author_id, body, internal) VALUES (?,?,?,?)',
      [ticket.id, req.user.id, body.trim(), isInternal]);
    // Requester reply while waiting_user reactivates the ticket.
    if (ticket.status === 'waiting_user' && ticket.requester_id === req.user.id) {
      await pool.query("UPDATE tickets SET status = 'in_progress' WHERE id = ?", [ticket.id]);
      await pool.query('INSERT INTO ticket_history (ticket_id, actor_id, event, detail) VALUES (?,?,?,?)',
        [ticket.id, req.user.id, 'status', 'waiting_user → in_progress (user replied)']);
      if (ticket.assignee_id) await notify(ticket.assignee_id, `User responded on ${ticket.number}`, `ردّ المستخدم على ${ticket.number}`);
    }
    // First response SLA stamp: first non-requester public comment.
    if (!ticket.first_response_at && req.user.id !== ticket.requester_id && !isInternal) {
      await pool.query('UPDATE tickets SET first_response_at = NOW() WHERE id = ? AND first_response_at IS NULL', [ticket.id]);
    }
    res.status(201).json({ ok: true });
  } catch (e) { next(e); }
});

// Promote a ticket into a project task — links both directions:
// project_tasks.from_ticket already existed (a text breadcrumb, ticket
// number only); tickets.linked_project_id now gets a real FK-backed
// value too, so the reverse lookup (which project is this ticket linked
// to) resolves without a text search. Only ever promoted once — a
// second attempt on an already-linked ticket is rejected outright rather
// than creating a duplicate task.
ticketsRouter.post('/:id/promote-to-task', async (req, res, next) => {
  try {
    const { projectId } = req.body || {};
    const [[ticket]] = await pool.query('SELECT * FROM tickets WHERE id = ?', [req.params.id]);
    if (!ticket) throw httpError(404, 'ticket not found');
    if (ticket.linked_project_id) throw httpError(400, 'ticket is already linked to a project');
    if (!canWorkTicket(req.user, ticket) && req.user.role !== 'admin') throw httpError(403, 'outside your section');

    const [[project]] = await pool.query(
      "SELECT * FROM projects WHERE id = ? AND status NOT IN ('completed','closed') AND deleted_at IS NULL", [projectId]);
    if (!project) throw httpError(400, 'active project not found');

    const [ins] = await pool.query(
      'INSERT INTO project_tasks (project_id, title_en, title_ar, description, assignee_id, due_date, from_ticket) VALUES (?,?,?,?,?,?,?)',
      [project.id, ticket.title, ticket.title, ticket.description, ticket.assignee_id, null, ticket.number]);
    await pool.query('UPDATE tickets SET linked_project_id = ? WHERE id = ?', [project.id, ticket.id]);
    await pool.query('INSERT INTO task_history (task_id, actor_id, event, detail) VALUES (?,?,?,?)',
      [ins.insertId, req.user.id, 'created', `promoted from ${ticket.number}`]);
    await pool.query('INSERT INTO ticket_history (ticket_id, actor_id, event, detail) VALUES (?,?,?,?)',
      [ticket.id, req.user.id, 'promoted', `${project.code}: ${ticket.title.slice(0, 380)}`]);
    await audit(req.user.id, 'ticket', ticket.id, 'promoted_to_task',
      null, { project_id: project.id, task_id: ins.insertId }, req.ip);
    if (ticket.assignee_id && ticket.assignee_id !== req.user.id) {
      await notify(ticket.assignee_id,
        `${ticket.number} was promoted to a task in "${project.name_en}"`,
        `تمت ترقية ${ticket.number} إلى مهمة في «${project.name_ar}»`);
    }

    res.status(201).json({ ok: true, projectId: project.id, taskId: ins.insertId });
  } catch (e) { next(e); }
});

ticketsRouter.post('/:id/assign', async (req, res, next) => {
  try {
    const [[ticket]] = await pool.query('SELECT * FROM tickets WHERE id = ?', [req.params.id]);
    if (!ticket) throw httpError(404, 'ticket not found');
    if (!canWorkTicket(req.user, ticket)) throw httpError(403, 'outside your section');
    if (ticket.status === 'pending_approval') throw httpError(400, 'ticket is awaiting approval and cannot be assigned yet');
    if (ticket.assignee_id && ticket.assignee_id !== req.user.id && req.user.role !== 'admin') {
      // Takeover requires the current assignee's approval.
      await pool.query(
        "INSERT INTO approvals (kind, entity_id, requested_by, approver_id) VALUES ('reassignment', ?, ?, ?)",
        [ticket.id, req.user.id, ticket.assignee_id]);
      await notify(ticket.assignee_id, `Reassignment requested on ${ticket.number}`, `طلب إعادة إسناد على ${ticket.number}`);
      return res.json({ ok: true, pendingApproval: true });
    }
    await pool.query("UPDATE tickets SET assignee_id = ?, status = IF(status = 'new', 'triage', status) WHERE id = ?",
      [req.user.id, ticket.id]);
    await pool.query('INSERT INTO ticket_history (ticket_id, actor_id, event) VALUES (?,?,?)', [ticket.id, req.user.id, 'assigned']);
    await audit(req.user.id, 'ticket', ticket.id, 'assigned', ticket.assignee_id, req.user.id, req.ip);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

/* ---------------------------- dependency link ---------------------------- */
// A lightweight sub-record on the parent ticket, not a whole new ticket —
// mirrors project_escalations exactly: raise, optionally assign, comment,
// resolve, all logged to the parent ticket's own timeline. No separate
// ticket number, no auto-assignment/load-balancing engine.
async function requireActiveUserTk(id, label = 'user') {
  const [[u]] = await pool.query('SELECT id, name_en, name_ar FROM users WHERE id = ? AND active = 1', [id]);
  if (!u) throw httpError(400, `${label} not found or inactive`);
  return u;
}

ticketsRouter.post('/:id/link-dependency', async (req, res, next) => {
  try {
    const { targetSectionCode, note, assigneeId } = req.body || {};
    if (!targetSectionCode) throw httpError(400, 'targetSectionCode required');
    if (!note?.trim()) throw httpError(400, 'note required');

    const [[parent]] = await pool.query('SELECT * FROM tickets WHERE id = ?', [req.params.id]);
    if (!parent) throw httpError(404, 'ticket not found');
    if (!canLinkDependency(req.user, parent)) throw httpError(403, 'outside your section');
    if (['resolved', 'closed'].includes(parent.status)) throw httpError(400, 'ticket is already closed');

    const [[section]] = await pool.query('SELECT * FROM sections WHERE code = ? AND active = 1', [targetSectionCode]);
    if (!section) throw httpError(400, 'unknown section');

    let assignee = null;
    if (assigneeId) assignee = await requireActiveUserTk(assigneeId, 'assignee');

    const [ins] = await pool.query(
      `INSERT INTO ticket_dependencies (ticket_id, raised_by, dept_code, section_code, note, assigned_to)
       VALUES (?,?,?,?,?,?)`,
      [parent.id, req.user.id, section.dept_code, targetSectionCode, note.trim().slice(0, 400), assignee?.id ?? null]);
    const id = ins.insertId;

    await pool.query('INSERT INTO ticket_history (ticket_id, actor_id, event, detail) VALUES (?,?,?,?)',
      [parent.id, req.user.id, 'dependency_linked', `${section.name_en} — ${note.trim().slice(0, 120)}`]);
    await audit(req.user.id, 'ticket', parent.id, 'dependency_linked', null,
      { dependencyId: id, sectionCode: targetSectionCode, note }, req.ip);

    if (assignee && assignee.id !== req.user.id) {
      await notify(assignee.id,
        `🔗 You were assigned a dependency on ${parent.number}`, `🔗 أُسندت إليك اعتمادية على ${parent.number}`);
    }
    res.status(201).json({ id });
  } catch (e) { next(e); }
});

ticketsRouter.post('/dependencies/:id/assign', async (req, res, next) => {
  try {
    const { userId } = req.body || {};
    const [[dep]] = await pool.query(
      `SELECT d.*, t.requester_id, t.assignee_id AS ticket_assignee_id, t.number
       FROM ticket_dependencies d JOIN tickets t ON t.id = d.ticket_id WHERE d.id = ?`, [req.params.id]);
    if (!dep) throw httpError(404, 'dependency not found');
    const canManage = req.user.role === 'admin' || req.user.id === dep.ticket_assignee_id || req.user.id === dep.raised_by;
    if (!canManage) throw httpError(403, 'only the ticket owner or admin can assign this dependency');
    if (dep.state === 'closed') throw httpError(400, 'dependency is resolved');
    const assignee = await requireActiveUserTk(userId, 'assignee');

    await pool.query('UPDATE ticket_dependencies SET assigned_to = ? WHERE id = ?', [assignee.id, dep.id]);
    await audit(req.user.id, 'ticket_dependency', dep.id, 'assigned', { assigned_to: dep.assigned_to }, { assigned_to: assignee.id }, req.ip);
    if (assignee.id !== req.user.id) {
      await notify(assignee.id, `🔗 You were assigned a dependency on ${dep.number}`, `🔗 أُسندت إليك اعتمادية على ${dep.number}`);
    }
    res.json({ ok: true });
  } catch (e) { next(e); }
});

ticketsRouter.post('/dependencies/:id/comments', async (req, res, next) => {
  try {
    const { body } = req.body || {};
    if (!body?.trim()) throw httpError(400, 'body required');
    const [[dep]] = await pool.query(
      `SELECT d.*, t.number FROM ticket_dependencies d JOIN tickets t ON t.id = d.ticket_id WHERE d.id = ?`, [req.params.id]);
    if (!dep) throw httpError(404, 'dependency not found');
    if (dep.state === 'closed') throw httpError(400, 'dependency is resolved');

    await pool.query('INSERT INTO ticket_dependency_comments (dependency_id, author_id, body) VALUES (?,?,?)',
      [dep.id, req.user.id, body.trim()]);
    await audit(req.user.id, 'ticket_dependency', dep.id, 'commented', null, { body: body.trim() }, req.ip);

    const recipients = new Set([dep.assigned_to, dep.raised_by].filter((id) => id && id !== req.user.id));
    for (const id of recipients) {
      await notify(id, `💬 New comment on a dependency for ${dep.number}`, `💬 تعليق جديد على اعتمادية ${dep.number}`);
    }
    res.status(201).json({ ok: true });
  } catch (e) { next(e); }
});

ticketsRouter.post('/dependencies/:id/resolve', async (req, res, next) => {
  try {
    const [[dep]] = await pool.query(
      `SELECT d.*, t.number, t.assignee_id AS ticket_assignee_id, t.status AS ticket_status
       FROM ticket_dependencies d JOIN tickets t ON t.id = d.ticket_id WHERE d.id = ?`, [req.params.id]);
    if (!dep) throw httpError(404, 'dependency not found');
    const canResolve = req.user.role === 'admin' || req.user.id === dep.ticket_assignee_id || req.user.id === dep.assigned_to;
    if (!canResolve) throw httpError(403, 'only the assignee, ticket owner, or admin can resolve this dependency');
    if (dep.state === 'closed') throw httpError(400, 'dependency is already resolved');

    await pool.query(
      "UPDATE ticket_dependencies SET state = 'closed', resolved_at = NOW(), resolved_by = ? WHERE id = ?",
      [req.user.id, dep.id]);
    await audit(req.user.id, 'ticket_dependency', dep.id, 'resolved', { state: 'open' }, { state: 'closed' }, req.ip);

    // Handback: log to the parent's own timeline and reopen it if it was
    // parked waiting on this dependency — same reopen rule the old
    // child-ticket design used, just without a second ticket involved.
    await pool.query('INSERT INTO ticket_history (ticket_id, actor_id, event, detail) VALUES (?,?,?,?)',
      [dep.ticket_id, req.user.id, 'dependency_resolved', dep.note]);
    if (isWaitingStatus(dep.ticket_status)) {
      await pool.query("UPDATE tickets SET status = 'in_progress' WHERE id = ?", [dep.ticket_id]);
      await pool.query('INSERT INTO ticket_history (ticket_id, actor_id, event, detail) VALUES (?,?,?,?)',
        [dep.ticket_id, null, 'status', `${dep.ticket_status} → in_progress (dependency resolved)`]);
    }
    if (dep.ticket_assignee_id && dep.ticket_assignee_id !== req.user.id) {
      await notify(dep.ticket_assignee_id,
        `✓ A dependency on ${dep.number} was resolved`, `✓ تم حل اعتمادية على ${dep.number}`);
    }
    res.json({ ok: true });
  } catch (e) { next(e); }
});

/* -------------------------- cross-department claim ------------------------ */
// A department that does not currently own the ticket asks to take it over.
// Unlike same-section reassignment (POST /:id/assign), this changes the
// ticket's owning section/department, so it always requires sign-off from
// the current owning department's manager before anything moves.
ticketsRouter.post('/:id/claim', async (req, res, next) => {
  try {
    const { scope } = req.body || {};
    const [[ticket]] = await pool.query('SELECT * FROM tickets WHERE id = ?', [req.params.id]);
    if (!ticket) throw httpError(404, 'ticket not found');
    if (!canClaimCrossDept(req.user, ticket)) throw httpError(403, 'cannot claim this ticket');
    if (['resolved', 'closed', 'pending_approval'].includes(ticket.status)) throw httpError(400, 'ticket not claimable');

    const [[pending]] = await pool.query(
      "SELECT id FROM approvals WHERE kind = 'dept_claim' AND entity_id = ? AND state = 'pending'", [ticket.id]);
    if (pending) throw httpError(400, 'a claim request is already pending on this ticket');

    const [[approver]] = await pool.query(
      "SELECT id FROM users WHERE role IN ('ict_manager','dept_head','section_manager') AND dept_code = ? AND active = 1 ORDER BY FIELD(role,'ict_manager','dept_head','section_manager') LIMIT 1",
      [ticket.dept_code]);
    if (!approver) throw httpError(500, 'no approver configured for the owning department');

    await pool.query(
      "INSERT INTO approvals (kind, entity_id, requested_by, approver_id, target_section_code, claim_scope) VALUES ('dept_claim', ?, ?, ?, ?, ?)",
      [ticket.id, req.user.id, approver.id, req.user.section_code, scope?.trim().slice(0, 400) || null]);
    await pool.query('INSERT INTO ticket_history (ticket_id, actor_id, event, detail) VALUES (?,?,?,?)',
      [ticket.id, req.user.id, 'claim_requested', req.user.section_code]);
    await notify(approver.id, `Claim requested on ${ticket.number}`, `طلب نقل على ${ticket.number}`);

    res.json({ ok: true, pendingApproval: true });
  } catch (e) { next(e); }
});

/* ------------------------------- priority ------------------------------- */
// Post-creation override. SLA targets derive from priority, so changing it
// re-stamps response/resolution due dates — the behaviour an ITIL desk needs.
ticketsRouter.post('/:id/priority', async (req, res, next) => {
  try {
    const { priority, reason } = req.body || {};
    if (!canOverridePriority(req.user.role)) throw httpError(403, 'priority override not permitted for your role');
    if (!['P1', 'P2', 'P3', 'P4'].includes(priority)) throw httpError(400, 'invalid priority');
    if (!reason?.trim() || reason.trim().length < 5) throw httpError(400, 'a reason of at least 5 characters is required');

    const [[ticket]] = await pool.query('SELECT * FROM tickets WHERE id = ?', [req.params.id]);
    if (!ticket) throw httpError(404, 'ticket not found');
    if (['resolved', 'closed'].includes(ticket.status)) throw httpError(400, 'ticket is already closed');
    if (ticket.priority === priority) throw httpError(400, 'ticket already has that priority');

    // Re-stamp the SLA window from the original creation time, so an override
    // corrects the target rather than granting a fresh clock.
    const { responseDue, resolutionDue } = slaDates(priority, new Date(ticket.created_at).getTime());
    const detail = `${ticket.priority} → ${priority}: ${reason.trim()}`.slice(0, 400);

    await tx(async (conn) => {
      await conn.query('UPDATE tickets SET priority = ?, response_due = ?, resolution_due = ? WHERE id = ?',
        [priority, responseDue, resolutionDue, ticket.id]);
      await conn.query('INSERT INTO ticket_history (ticket_id, actor_id, event, detail) VALUES (?,?,?,?)',
        [ticket.id, req.user.id, 'priority', detail]);
    });
    await audit(req.user.id, 'ticket', ticket.id, 'priority',
      { priority: ticket.priority }, { priority, reason: reason.trim() }, req.ip);
    if (ticket.assignee_id && ticket.assignee_id !== req.user.id) {
      await notify(ticket.assignee_id,
        `Priority changed to ${priority} on ${ticket.number}: ${reason.trim()}`,
        `تغيّرت الأولوية إلى ${priority} في ${ticket.number}: ${reason.trim()}`);
    }
    res.json({ ok: true, priority, responseDue, resolutionDue });
  } catch (e) { next(e); }
});

/* ------------------------------ attachments ----------------------------- */
// Visibility gate reused by upload + download: the same role scope that
// governs the ticket itself.
async function visibleTicket(user, id) {
  const [where, params] = scopeWhere(user);
  const [[ticket]] = await pool.query(
    `SELECT t.* FROM tickets t WHERE t.id = ? AND ${where}`, [id, ...params]);
  return ticket || null;
}

ticketsRouter.post('/:id/attachments', (req, res, next) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') return next(httpError(400, 'file exceeds the 10MB limit'));
      return next(err.status ? err : httpError(400, 'upload failed'));
    }
    next();
  });
}, async (req, res, next) => {
  const cleanup = async () => { if (req.file) await unlink(req.file.path).catch(() => {}); };
  try {
    if (!req.file) throw httpError(400, 'file required');
    const ticket = await visibleTicket(req.user, req.params.id);
    if (!ticket) { await cleanup(); throw httpError(404, 'ticket not found'); }
    if (ticket.status === 'closed') { await cleanup(); throw httpError(400, 'ticket is closed'); }

    const fileName = safeFileName(req.file.originalname);
    const [ins] = await pool.query(
      `INSERT INTO ticket_attachments (ticket_id, uploader_id, file_name, mime_type, size_bytes, storage_path)
       VALUES (?,?,?,?,?,?)`,
      [ticket.id, req.user.id, fileName, req.file.mimetype, req.file.size, path.basename(req.file.path)]);
    await pool.query('INSERT INTO ticket_history (ticket_id, actor_id, event, detail) VALUES (?,?,?,?)',
      [ticket.id, req.user.id, 'attachment', fileName.slice(0, 400)]);
    await audit(req.user.id, 'ticket', ticket.id, 'attachment_added', null,
      { file: fileName, size: req.file.size, mime: req.file.mimetype }, req.ip);

    res.status(201).json({
      attachment: {
        id: ins.insertId, file_name: fileName, mime_type: req.file.mimetype,
        size_bytes: req.file.size, uploader_id: req.user.id, created_at: new Date(),
      },
    });
  } catch (e) { await cleanup(); next(e); }
});

/* ------------------------------ escalation ------------------------------- */
// No scheduler exists in this codebase (Hostinger/Passenger shared hosting
// doesn't reliably keep an in-process setInterval alive between requests),
// so SLA-breach escalation is swept lazily: the frontend calls this once per
// session refresh, catching breaches whenever anyone is actively using the
// app. ticket_escalations' UNIQUE(ticket_id, severity, level) makes repeated
// sweeps a no-op at a given level — a breach only ever escalates once per
// level, but can advance through the configured ladder (ESCALATION_LEVELS)
// if the current level's escalation has sat open past its configured
// re-escalation window.
ticketsRouter.post('/escalations/sweep', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT * FROM tickets WHERE status NOT IN ('resolved','closed')
       AND (response_due < NOW() OR resolution_due < NOW())`);

    const escalated = [];
    for (const ticket of rows) {
      const fields = breachedSlaFields(ticket, Date.now());
      if (!fields.length) continue;

      for (const severity of fields) {
        const [existing] = await pool.query(
          "SELECT * FROM ticket_escalations WHERE ticket_id = ? AND severity = ? AND state = 'open' ORDER BY level DESC LIMIT 1",
          [ticket.id, severity]);
        const current = existing[0];
        // Not yet escalated at all: start at level 1. Already escalated:
        // only advance if that level's configured window has elapsed —
        // otherwise leave it alone (still open, waiting on its current
        // escalatee, not re-escalated every sweep).
        let targetLevel = 1;
        if (current) {
          const cfg = ESCALATION_LEVELS.find((l) => l.level === current.level);
          if (!cfg || cfg.hoursBeforeNextLevel == null) continue; // terminal level, or unknown — nothing further to do
          const elapsedHours = (Date.now() - new Date(current.created_at).getTime()) / 3600e3;
          if (elapsedHours < cfg.hoursBeforeNextLevel) continue; // window not elapsed yet
          targetLevel = current.level + 1;
        }
        const levelCfg = ESCALATION_LEVELS.find((l) => l.level === targetLevel);
        if (!levelCfg) continue; // ladder doesn't go this high

        const [[manager]] = await pool.query(
          'SELECT id FROM users WHERE role = ? AND dept_code = ? AND active = 1 LIMIT 1',
          [levelCfg.role, ticket.dept_code]);
        if (!manager) continue;

        const [ins] = await pool.query(
          'INSERT IGNORE INTO ticket_escalations (ticket_id, severity, level, escalated_to, reason) VALUES (?,?,?,?,?)',
          [ticket.id, severity, targetLevel, manager.id, `${severity} SLA breached (level ${targetLevel})`]);
        if (!ins.affectedRows) continue; // race with another sweep — no-op

        escalated.push(ticket.id);
        await pool.query('INSERT INTO ticket_history (ticket_id, actor_id, event, detail) VALUES (?,?,?,?)',
          [ticket.id, null, 'escalated', `${severity} SLA breached, level ${targetLevel} → ${manager.id}`]);
        await notify(manager.id,
          `⚠ ${ticket.number} breached its ${severity} SLA (level ${targetLevel})`,
          `⚠ تجاوزت ${ticket.number} مهلة ${severity === 'response' ? 'الاستجابة' : 'الحل'} (المستوى ${targetLevel})`);
      }
    }

    res.json({ escalated });
  } catch (e) { next(e); }
});

ticketsRouter.get('/:id/attachments/:attachmentId/download', async (req, res, next) => {
  try {
    const ticket = await visibleTicket(req.user, req.params.id);
    if (!ticket) throw httpError(404, 'ticket not found');
    const [[att]] = await pool.query(
      'SELECT * FROM ticket_attachments WHERE id = ? AND ticket_id = ?',
      [req.params.attachmentId, ticket.id]);
    if (!att) throw httpError(404, 'attachment not found');

    // storage_path holds a bare generated basename; re-resolve it against the
    // configured directory and verify containment before opening.
    const full = path.resolve(config.uploadDir, path.basename(att.storage_path));
    if (!full.startsWith(path.resolve(config.uploadDir))) throw httpError(400, 'invalid storage path');

    const inline = req.query.disposition === 'inline';
    res.setHeader('Content-Type', att.mime_type);
    res.setHeader('Content-Length', att.size_bytes);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition',
      `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(att.file_name)}`);
    const stream = createReadStream(full);
    stream.on('error', () => next(httpError(404, 'stored file is missing')));
    stream.pipe(res);
  } catch (e) { next(e); }
});
