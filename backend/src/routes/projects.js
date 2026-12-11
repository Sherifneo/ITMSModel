import { Router } from 'express';
import { createReadStream } from 'node:fs';
import { mkdir, unlink } from 'node:fs/promises';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import multer from 'multer';
import { pool, tx } from '../db.js';
import { config } from '../config.js';
import { requireAuth, requireRole, audit, notify, httpError } from '../middleware.js';
import {
  canCreateProject, projectCode, parseEstDays, parseEstHours,
  canAccessProjectDocs, MAX_ATTACHMENT_BYTES, isAllowedAttachment, safeFileName,
} from '../rules.js';

export const projectsRouter = Router();
projectsRouter.use(requireAuth);

// Same storage convention as ticket attachments: opaque on-disk name,
// original file name kept only in the DB row, stored outside the
// Passenger per-deploy folder via config.uploadDir.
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

// Resolves the caller's access to a project's documents: owner, any member
// of its assigned team (if it has one), or a governance role.
async function projectDocAccess(user, projectId) {
  const [[project]] = await pool.query('SELECT * FROM projects WHERE id = ? AND deleted_at IS NULL', [projectId]);
  if (!project) return { project: null, allowed: false };
  let teamMemberIds = [];
  if (project.team_id) {
    const [rows] = await pool.query('SELECT user_id FROM team_members WHERE team_id = ?', [project.team_id]);
    teamMemberIds = rows.map((r) => r.user_id);
  }
  return { project, allowed: canAccessProjectDocs(user, project, teamMemberIds) };
}

// Active, existing user — used by every assignee/owner input.
async function requireActiveUser(id, label = 'user') {
  const [[u]] = await pool.query('SELECT id, name_en, name_ar FROM users WHERE id = ? AND active = 1', [id]);
  if (!u) throw httpError(400, `${label} not found or inactive`);
  return u;
}

projectsRouter.get('/', async (req, res, next) => {
  try {
    const filters = ['p.deleted_at IS NULL']; const params = [];
    for (const [key, col] of [['dept', 'dept_code'], ['program', 'program'], ['status', 'status'], ['priority', 'priority']]) {
      if (req.query[key]) { filters.push(`${col} = ?`); params.push(req.query[key]); }
    }
    if (req.query.delayed === '1') filters.push('is_delayed = 1');
    const [rows] = await pool.query(
      `SELECT p.*, u.name_en AS owner_name,
        tm.name_en AS team_name_en, tm.name_ar AS team_name_ar,
        (SELECT COUNT(*) FROM project_escalations e WHERE e.project_id = p.id AND e.state = 'open') AS open_escalations,
        (SELECT COUNT(*) FROM project_tasks tk
          WHERE tk.project_id = p.id AND tk.col <> 'done' AND tk.deleted_at IS NULL
            AND tk.due_date IS NOT NULL AND tk.due_date < CURDATE()) AS overdue_tasks
       FROM projects p JOIN users u ON u.id = p.owner_id
       LEFT JOIN teams tm ON tm.id = p.team_id
       WHERE ${filters.join(' AND ')} ORDER BY p.created_at DESC, p.id DESC`, params);
    res.json({ projects: rows });
  } catch (e) { next(e); }
});

// Create a project. Portfolio governance roles only — agents/staff raise
// tickets rather than opening projects. Code is generated server-side in the
// seeded SBAHC-YYYY-NNNN format.
projectsRouter.post('/', async (req, res, next) => {
  try {
    if (!canCreateProject(req.user.role)) throw httpError(403, 'not permitted to create projects');
    const {
      nameEn, nameAr, description, deptCode, ownerId, teamId,
      program, priority, stakeholder, plannedStart, plannedEnd,
    } = req.body || {};
    const en = (nameEn || '').trim();
    if (!en) throw httpError(400, 'project name required');
    // The schema requires both names; mirror EN into AR when no Arabic name
    // is supplied rather than rejecting the form.
    const ar = (nameAr || '').trim() || en;
    if (!deptCode) throw httpError(400, 'department required');

    const [[dept]] = await pool.query('SELECT code FROM departments WHERE code = ? AND active = 1', [deptCode]);
    if (!dept) throw httpError(400, 'unknown department');
    const owner = await requireActiveUser(ownerId || req.user.id, 'project manager');
    if (teamId != null) {
      const [[team]] = await pool.query('SELECT id FROM teams WHERE id = ? AND active = 1', [teamId]);
      if (!team) throw httpError(400, 'unknown team');
    }
    const prio = ['critical', 'high', 'medium', 'low'].includes(priority) ? priority : 'medium';

    const created = await tx(async (conn) => {
      const [[{ n }]] = await conn.query('SELECT COUNT(*) + 1 AS n FROM projects');
      let code = projectCode(n);
      // COUNT-derived sequence can collide with the seeded legacy codes; walk
      // forward to the first free one under the transaction.
      for (let i = 0; i < 200; i += 1) {
        const [[hit]] = await conn.query('SELECT id FROM projects WHERE code = ?', [code]);
        if (!hit) break;
        code = projectCode(n + i + 1);
      }
      const [ins] = await conn.query(
        `INSERT INTO projects (code, name_en, name_ar, description, dept_code, program, owner_id,
           stakeholder, team_id, status, completion, priority, planned_start, planned_end)
         VALUES (?,?,?,?,?,?,?,?,?, 'not_started', 0, ?,?,?)`,
        [code, en, ar, description?.trim() || null, deptCode, program || 'erp', owner.id,
          stakeholder?.trim() || null, teamId ?? null, prio, plannedStart || null, plannedEnd || null]);
      // Auto-add a Kick-off milestone at the planned start date (or today if
      // none given), inside the same transaction so a failed project create
      // never leaves an orphan milestone.
      const kickoffDate = plannedStart || new Date().toISOString().slice(0, 10);
      await conn.query(
        'INSERT INTO project_milestones (project_id, name_en, name_ar, planned_date, status) VALUES (?,?,?,?,?)',
        [ins.insertId, 'Kick-off', 'الانطلاق', kickoffDate, 'done']);
      return { id: ins.insertId, code };
    });

    await audit(req.user.id, 'project', created.id, 'created', null,
      { code: created.code, name: en, dept: deptCode, owner: owner.id, team: teamId ?? null }, req.ip);
    if (owner.id !== req.user.id) {
      await notify(owner.id,
        `You have been assigned as project manager of "${en}" (${created.code})`,
        `تم تعيينك مديراً لمشروع «${ar}» (${created.code})`);
    }
    res.status(201).json(created);
  } catch (e) { next(e); }
});

// Edit an existing project. Owner-only (or admin) — not a broader
// governance-role list, so this must run after fetching the project to
// know who owns it. Partial update: any field omitted from the body
// keeps its current value, mirroring PUT /users/:id.
projectsRouter.put('/:id', async (req, res, next) => {
  try {
    const [[project]] = await pool.query('SELECT * FROM projects WHERE id = ? AND deleted_at IS NULL', [req.params.id]);
    if (!project) throw httpError(404, 'project not found');
    const canEdit = project.owner_id === req.user.id || req.user.role === 'admin';
    if (!canEdit) throw httpError(403, 'only the project owner or admin can edit this project');

    const {
      nameEn, nameAr, description, deptCode, ownerId, teamId,
      program, priority, status, completion, stakeholder, plannedStart, plannedEnd,
    } = req.body || {};

    if (deptCode !== undefined) {
      const [[dept]] = await pool.query('SELECT code FROM departments WHERE code = ? AND active = 1', [deptCode]);
      if (!dept) throw httpError(400, 'unknown department');
    }
    let ownerRowId = project.owner_id;
    if (ownerId !== undefined) ownerRowId = (await requireActiveUser(ownerId, 'project manager')).id;
    if (teamId !== undefined && teamId != null) {
      const [[team]] = await pool.query('SELECT id FROM teams WHERE id = ? AND active = 1', [teamId]);
      if (!team) throw httpError(400, 'unknown team');
    }
    if (priority !== undefined && !['critical', 'high', 'medium', 'low'].includes(priority)) {
      throw httpError(400, 'invalid priority');
    }
    if (status !== undefined && !['not_started', 'in_progress', 'on_hold', 'suspended', 'completed'].includes(status)) {
      throw httpError(400, 'invalid status');
    }
    if (completion !== undefined && (!Number.isInteger(completion) || completion < 0 || completion > 100)) {
      throw httpError(400, 'completion must be an integer 0-100');
    }

    const next_ = {
      name_en: nameEn !== undefined ? (nameEn || '').trim() || project.name_en : project.name_en,
      name_ar: nameAr !== undefined ? (nameAr || '').trim() || project.name_ar : project.name_ar,
      description: description !== undefined ? (description?.trim() || null) : project.description,
      dept_code: deptCode !== undefined ? deptCode : project.dept_code,
      owner_id: ownerRowId,
      team_id: teamId !== undefined ? teamId : project.team_id,
      program: program !== undefined ? program : project.program,
      priority: priority !== undefined ? priority : project.priority,
      status: status !== undefined ? status : project.status,
      completion: completion !== undefined ? completion : project.completion,
      stakeholder: stakeholder !== undefined ? (stakeholder?.trim() || null) : project.stakeholder,
      planned_start: plannedStart !== undefined ? (plannedStart || null) : project.planned_start,
      planned_end: plannedEnd !== undefined ? (plannedEnd || null) : project.planned_end,
    };

    await pool.query(
      `UPDATE projects SET name_en=?, name_ar=?, description=?, dept_code=?, owner_id=?, team_id=?,
         program=?, priority=?, status=?, completion=?, stakeholder=?, planned_start=?, planned_end=?
       WHERE id = ?`,
      [next_.name_en, next_.name_ar, next_.description, next_.dept_code, next_.owner_id, next_.team_id,
        next_.program, next_.priority, next_.status, next_.completion, next_.stakeholder,
        next_.planned_start, next_.planned_end, project.id]);

    await audit(req.user.id, 'project', project.id, 'updated', {
      name_en: project.name_en, dept_code: project.dept_code, owner_id: project.owner_id,
      priority: project.priority, status: project.status, completion: project.completion,
    }, next_, req.ip);

    if (next_.owner_id !== project.owner_id) {
      await notify(next_.owner_id,
        `You have been assigned as project manager of "${next_.name_en}" (${project.code})`,
        `تم تعيينك مديراً لمشروع «${next_.name_ar}» (${project.code})`);
    }

    // Auto-add a Closure milestone the moment status becomes Completed —
    // once only, so toggling status away and back never duplicates it.
    if (next_.status === 'completed' && project.status !== 'completed') {
      const [[existing]] = await pool.query(
        "SELECT id FROM project_milestones WHERE project_id = ? AND name_en = 'Closure'", [project.id]);
      if (!existing) {
        await pool.query(
          'INSERT INTO project_milestones (project_id, name_en, name_ar, planned_date, status) VALUES (?,?,?,?,?)',
          [project.id, 'Closure', 'الإقفال', new Date().toISOString().slice(0, 10), 'done']);
      }
    }

    res.json({ id: project.id, code: project.code });
  } catch (e) { next(e); }
});

// Soft delete — owner or admin only, same gate as edit. The client makes the
// caller type the project's exact name as a confirmation step; the server
// re-checks it independently rather than trusting that UI gate, since this
// is a destructive action. Every other "remove" in this app is a soft
// toggle (active flag) — this follows the same precedent via deleted_at,
// so the row, its tasks, milestones, escalations, documents, and full
// history all stay intact and simply stop appearing anywhere.
projectsRouter.delete('/:id', async (req, res, next) => {
  try {
    const [[project]] = await pool.query('SELECT * FROM projects WHERE id = ? AND deleted_at IS NULL', [req.params.id]);
    if (!project) throw httpError(404, 'project not found');
    const canDelete = project.owner_id === req.user.id || req.user.role === 'admin';
    if (!canDelete) throw httpError(403, 'only the project owner or admin can delete this project');

    const { confirmName } = req.body || {};
    if ((confirmName || '').trim() !== project.name_en.trim()) {
      throw httpError(400, 'project name confirmation did not match');
    }

    await pool.query('UPDATE projects SET deleted_at = NOW() WHERE id = ?', [project.id]);
    await audit(req.user.id, 'project', project.id, 'deleted', { name_en: project.name_en }, null, req.ip);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// Automatic overdue-project escalation. Same lazy-sweep pattern as
// POST /tickets/escalations/sweep — no scheduler exists on this hosting, so
// the frontend calls this once per Projects refresh. Idempotent: a project
// never gets a second open 'overdue' escalation while the first is still
// open (checked per-project below, since there's no natural unique index —
// a project can accumulate multiple *resolved* overdue escalations over
// time if it slips its date more than once).
projectsRouter.post('/escalations/sweep', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT * FROM projects WHERE status NOT IN ('completed','on_hold')
       AND planned_end IS NOT NULL AND planned_end < CURDATE() AND deleted_at IS NULL`);

    const escalated = [];
    for (const project of rows) {
      const [[existing]] = await pool.query(
        "SELECT id FROM project_escalations WHERE project_id = ? AND trigger_type = 'overdue' AND state = 'open'",
        [project.id]);
      if (existing) continue;

      const [ins] = await pool.query(
        `INSERT INTO project_escalations (project_id, raised_by, reason, state, trigger_type)
         VALUES (?, NULL, 'Planned end date exceeded', 'open', 'overdue')`,
        [project.id]);
      escalated.push(project.id);
      await audit(null, 'project_escalation', ins.insertId, 'auto_escalated',
        null, { project_id: project.id, planned_end: project.planned_end }, req.ip);

      const [team] = await pool.query(
        `SELECT u.id FROM escalation_team_members m JOIN users u ON u.id = m.user_id WHERE u.active = 1`);
      const recipients = new Set(team.map((t) => t.id));
      if (recipients.size === 0) {
        // No escalation team configured yet — fall back to the same fixed
        // manager list manual escalation already notifies, so the feature
        // still does something useful out of the box.
        const [managers] = await pool.query(
          "SELECT id FROM users WHERE (role = 'admin' OR (role = 'dept_head' AND dept_code IN ('EITD','SPMO'))) AND active = 1");
        for (const m of managers) recipients.add(m.id);
      }
      recipients.add(project.owner_id);

      for (const id of recipients) {
        await notify(id,
          `⏰ "${project.name_en}" (${project.code}) has passed its planned end date and was auto-escalated`,
          `⏰ تجاوز مشروع «${project.name_ar}» (${project.code}) تاريخ الإقفال المخطط وتم تصعيده تلقائياً`);
      }
    }

    res.json({ escalated });
  } catch (e) { next(e); }
});

projectsRouter.get('/:id', async (req, res, next) => {
  try {
    const [[project]] = await pool.query(
      `SELECT p.*, tm.name_en AS team_name_en, tm.name_ar AS team_name_ar
       FROM projects p LEFT JOIN teams tm ON tm.id = p.team_id WHERE p.id = ? AND p.deleted_at IS NULL`, [req.params.id]);
    if (!project) throw httpError(404, 'project not found');
    // is_overdue is computed in SQL, never written back — a slipped date must
    // not silently rewrite a board column somebody set by hand.
    const [tasks] = await pool.query(
      `SELECT t.*, (SELECT COUNT(*) FROM task_comments c WHERE c.task_id = t.id) AS comment_count,
        (t.due_date IS NOT NULL AND t.due_date < CURDATE() AND t.col <> 'done') AS is_overdue
       FROM project_tasks t WHERE t.project_id = ? AND t.deleted_at IS NULL ORDER BY t.created_at`, [project.id]);
    // Read side of task_comments. Without this the board wrote comments the UI
    // could never read back (comment_count moved, the thread stayed empty).
    // One extra query for the whole board, grouped in JS — same shape the
    // ticket detail endpoint uses.
    if (tasks.length) {
      const ids = tasks.map((t) => t.id);
      const [comments] = await pool.query(
        `SELECT c.id, c.task_id, c.author_id, c.body, c.created_at, u.name_en AS author_name
         FROM task_comments c JOIN users u ON u.id = c.author_id
         WHERE c.task_id IN (${ids.map(() => '?').join(',')})
         ORDER BY c.created_at`, ids);
      const byTask = new Map(ids.map((id) => [id, []]));
      for (const c of comments) byTask.get(c.task_id)?.push(c);
      for (const t of tasks) t.comments = byTask.get(t.id) || [];
    }
    const [milestones] = await pool.query(
      'SELECT * FROM project_milestones WHERE project_id = ? ORDER BY planned_date', [project.id]);
    const [phases] = await pool.query(
      'SELECT * FROM project_phases WHERE project_id = ? ORDER BY sequence', [project.id]);
    const [escalations] = await pool.query(
      'SELECT * FROM project_escalations WHERE project_id = ? ORDER BY created_at DESC', [project.id]);
    // Same read-side pattern as task_comments above: batch-fetch every
    // escalation's comments in one query rather than one query per escalation.
    if (escalations.length) {
      const ids = escalations.map((e) => e.id);
      const [comments] = await pool.query(
        `SELECT c.id, c.escalation_id, c.author_id, c.body, c.created_at, u.name_en AS author_name
         FROM escalation_comments c JOIN users u ON u.id = c.author_id
         WHERE c.escalation_id IN (${ids.map(() => '?').join(',')})
         ORDER BY c.created_at`, ids);
      const byEscalation = new Map(ids.map((id) => [id, []]));
      for (const c of comments) byEscalation.get(c.escalation_id)?.push(c);
      for (const e of escalations) e.comments = byEscalation.get(e.id) || [];
    }
    const [documents] = await pool.query(
      'SELECT id, file_name, mime_type, size_bytes, uploader_id, created_at FROM project_documents WHERE project_id = ? ORDER BY created_at DESC',
      [project.id]);
    const [risks] = await pool.query('SELECT * FROM project_risks WHERE project_id = ? ORDER BY created_at DESC', [project.id]);
    const [issues] = await pool.query('SELECT * FROM project_issues WHERE project_id = ? ORDER BY created_at DESC', [project.id]);
    const [actions] = await pool.query('SELECT * FROM project_actions WHERE project_id = ? ORDER BY created_at DESC', [project.id]);
    const [decisions] = await pool.query('SELECT * FROM project_decisions WHERE project_id = ? ORDER BY decided_on DESC', [project.id]);
    const [changeRequests] = await pool.query(
      `SELECT cr.*,
         (SELECT ap.state FROM approvals ap WHERE ap.kind = 'change_request' AND ap.entity_id = cr.id ORDER BY ap.created_at DESC LIMIT 1) AS approval_state,
         (SELECT ap.id FROM approvals ap WHERE ap.kind = 'change_request' AND ap.entity_id = cr.id ORDER BY ap.created_at DESC LIMIT 1) AS approval_id
       FROM project_change_requests cr WHERE cr.project_id = ? ORDER BY cr.created_at DESC`, [project.id]);
    res.json({ project, tasks, milestones, phases, escalations, documents, risks, issues, actions, decisions, changeRequests });
  } catch (e) { next(e); }
});

/* ------------------------------ documents -------------------------------- */
projectsRouter.post('/:id/documents', (req, res, next) => {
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
    const { project, allowed } = await projectDocAccess(req.user, req.params.id);
    if (!project) { await cleanup(); throw httpError(404, 'project not found'); }
    if (!allowed) { await cleanup(); throw httpError(403, 'not permitted to upload documents to this project'); }

    const fileName = safeFileName(req.file.originalname);
    const [ins] = await pool.query(
      `INSERT INTO project_documents (project_id, uploader_id, file_name, mime_type, size_bytes, storage_path)
       VALUES (?,?,?,?,?,?)`,
      [project.id, req.user.id, fileName, req.file.mimetype, req.file.size, path.basename(req.file.path)]);
    await audit(req.user.id, 'project', project.id, 'document_added', null,
      { file: fileName, size: req.file.size, mime: req.file.mimetype }, req.ip);

    res.status(201).json({
      document: {
        id: ins.insertId, file_name: fileName, mime_type: req.file.mimetype,
        size_bytes: req.file.size, uploader_id: req.user.id, created_at: new Date(),
      },
    });
  } catch (e) { await cleanup(); next(e); }
});

projectsRouter.get('/:id/documents/:docId/download', async (req, res, next) => {
  try {
    const { project, allowed } = await projectDocAccess(req.user, req.params.id);
    if (!project) throw httpError(404, 'project not found');
    if (!allowed) throw httpError(403, 'not permitted to view documents on this project');
    const [[doc]] = await pool.query(
      'SELECT * FROM project_documents WHERE id = ? AND project_id = ?',
      [req.params.docId, project.id]);
    if (!doc) throw httpError(404, 'document not found');

    const full = path.resolve(config.uploadDir, path.basename(doc.storage_path));
    if (!full.startsWith(path.resolve(config.uploadDir))) throw httpError(400, 'invalid storage path');

    const inline = req.query.disposition === 'inline';
    res.setHeader('Content-Type', doc.mime_type);
    res.setHeader('Content-Length', doc.size_bytes);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition',
      `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(doc.file_name)}`);
    const stream = createReadStream(full);
    stream.on('error', () => next(httpError(404, 'stored file is missing')));
    stream.pipe(res);
  } catch (e) { next(e); }
});

projectsRouter.post('/:id/tasks', async (req, res, next) => {
  try {
    const { title, description, estDays, estHours, dueDate, assigneeId, phaseId } = req.body || {};
    if (!title?.trim()) throw httpError(400, 'title required');
    const [[project]] = await pool.query(
      "SELECT * FROM projects WHERE id = ? AND status NOT IN ('completed','closed') AND deleted_at IS NULL", [req.params.id]);
    if (!project) throw httpError(404, 'active project not found');
    // Optional assignee; falls back to the creator, preserving the previous
    // behaviour for callers that don't send one.
    const assignee = assigneeId ? await requireActiveUser(assigneeId, 'assignee') : { id: req.user.id };
    // Hours are the sub-day remainder alongside estDays (0–23); both are
    // optional and validated in rules.js so the range logic is unit-testable.
    let days; let hours;
    try {
      days = parseEstDays(estDays);
      hours = parseEstHours(estHours);
    } catch (badEstimate) { throw httpError(400, badEstimate.message); }
    let phase = null;
    if (phaseId != null) {
      const [[p]] = await pool.query('SELECT id FROM project_phases WHERE id = ? AND project_id = ?', [phaseId, project.id]);
      if (!p) throw httpError(400, 'phase not found on this project');
      phase = p.id;
    }
    const [ins] = await pool.query(
      'INSERT INTO project_tasks (project_id, title_en, title_ar, description, assignee_id, est_days, est_hours, due_date, phase_id) VALUES (?,?,?,?,?,?,?,?,?)',
      [project.id, title.trim(), title.trim(), description?.trim() || null, assignee.id, days, hours, dueDate || null, phase]);
    await pool.query('INSERT INTO task_history (task_id, actor_id, event, detail) VALUES (?,?,?,?)',
      [ins.insertId, req.user.id, 'created', title.trim().slice(0, 400)]);
    await audit(req.user.id, 'task', ins.insertId, 'created', null,
      { title, project: project.code, assignee: assignee.id }, req.ip);
    if (assignee.id !== req.user.id) {
      await notify(assignee.id,
        `New task assigned to you in "${project.name_en}": ${title.trim()}`,
        `مهمة جديدة مسندة إليك في «${project.name_ar}»: ${title.trim()}`);
    }
    res.status(201).json({ id: ins.insertId, assigneeId: assignee.id });
  } catch (e) { next(e); }
});

// Reassign an existing task. Recorded in task_history for provenance.
projectsRouter.post('/tasks/:taskId/assign', async (req, res, next) => {
  try {
    const { assigneeId } = req.body || {};
    if (!assigneeId) throw httpError(400, 'assigneeId required');
    const [[task]] = await pool.query(
      `SELECT t.*, p.name_en AS project_name_en, p.name_ar AS project_name_ar
       FROM project_tasks t JOIN projects p ON p.id = t.project_id WHERE t.id = ? AND t.deleted_at IS NULL`, [req.params.taskId]);
    if (!task) throw httpError(404, 'task not found');
    if (task.col === 'done') throw httpError(400, 'completed tasks are locked');
    const assignee = await requireActiveUser(assigneeId, 'assignee');
    if (task.assignee_id === assignee.id) throw httpError(400, 'task already assigned to that user');

    await pool.query('UPDATE project_tasks SET assignee_id = ? WHERE id = ?', [assignee.id, task.id]);
    await pool.query('INSERT INTO task_history (task_id, actor_id, event, detail) VALUES (?,?,?,?)',
      [task.id, req.user.id, 'assigned', `${task.assignee_id ?? '—'} → ${assignee.id}`]);
    await audit(req.user.id, 'task', task.id, 'assigned', task.assignee_id, assignee.id, req.ip);
    if (assignee.id !== req.user.id) {
      await notify(assignee.id,
        `Task assigned to you in "${task.project_name_en}": ${task.title_en}`,
        `مهمة مسندة إليك في «${task.project_name_ar}»: ${task.title_ar}`);
    }
    res.json({ ok: true, assigneeId: assignee.id });
  } catch (e) { next(e); }
});

// Move a task into a different phase (or clear it, phaseId: null) — kept
// separate from /move since phase and kanban column are two independent
// dimensions: a task keeps its kanban status regardless of which phase
// it's grouped under.
projectsRouter.post('/tasks/:taskId/phase', async (req, res, next) => {
  try {
    const { phaseId } = req.body || {};
    const [[task]] = await pool.query('SELECT * FROM project_tasks WHERE id = ? AND deleted_at IS NULL', [req.params.taskId]);
    if (!task) throw httpError(404, 'task not found');
    if (phaseId != null) {
      const [[phase]] = await pool.query('SELECT id FROM project_phases WHERE id = ? AND project_id = ?', [phaseId, task.project_id]);
      if (!phase) throw httpError(400, 'phase not found on this project');
    }
    await pool.query('UPDATE project_tasks SET phase_id = ? WHERE id = ?', [phaseId ?? null, task.id]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

projectsRouter.post('/tasks/:taskId/move', async (req, res, next) => {
  try {
    const { col } = req.body || {};
    if (!['backlog', 'todo', 'in_progress', 'review'].includes(col)) throw httpError(400, 'invalid column (done requires approval)');
    const [[task]] = await pool.query('SELECT * FROM project_tasks WHERE id = ? AND deleted_at IS NULL', [req.params.taskId]);
    if (!task) throw httpError(404, 'task not found');
    if (task.col === 'done') throw httpError(400, 'completed tasks are locked');
    await pool.query('UPDATE project_tasks SET col = ? WHERE id = ?', [col, task.id]);
    if (col === 'review') {
      const [[approver]] = await pool.query(
        "SELECT id FROM users WHERE role IN ('ict_manager','dept_head') AND dept_code = 'EITD' AND active = 1 ORDER BY FIELD(role,'ict_manager','dept_head') LIMIT 1");
      if (approver) {
        await pool.query(
          "INSERT INTO approvals (kind, entity_id, requested_by, approver_id) VALUES ('task_review', ?, ?, ?)",
          [task.id, req.user.id, approver.id]);
        await notify(approver.id, `Task ready for review: ${task.title_en}`, `مهمة جاهزة للمراجعة: ${task.title_ar}`);
      }
    }
    await pool.query('INSERT INTO task_history (task_id, actor_id, event, detail) VALUES (?,?,?,?)',
      [task.id, req.user.id, 'moved', `${task.col} → ${col}`]);
    await audit(req.user.id, 'task', task.id, 'moved', task.col, col, req.ip);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

projectsRouter.post('/tasks/:taskId/comments', async (req, res, next) => {
  try {
    const { body } = req.body || {};
    if (!body?.trim()) throw httpError(400, 'body required');
    const [[task]] = await pool.query('SELECT * FROM project_tasks WHERE id = ? AND deleted_at IS NULL', [req.params.taskId]);
    if (!task) throw httpError(404, 'task not found');
    if (task.col === 'done') throw httpError(400, 'completed tasks are locked');
    await pool.query('INSERT INTO task_comments (task_id, author_id, body) VALUES (?,?,?)',
      [task.id, req.user.id, body.trim()]);
    res.status(201).json({ ok: true });
  } catch (e) { next(e); }
});

// Soft delete a task — gated to the owning project's owner or admin (tasks
// have no independent ownership concept, only an assignee). Same
// deleted_at pattern as project delete: the row and its comments/history
// stay intact, it just stops appearing on the board.
projectsRouter.delete('/tasks/:taskId', async (req, res, next) => {
  try {
    const [[task]] = await pool.query(
      `SELECT t.*, p.owner_id AS project_owner_id, p.name_en AS project_name_en
       FROM project_tasks t JOIN projects p ON p.id = t.project_id
       WHERE t.id = ? AND t.deleted_at IS NULL`, [req.params.taskId]);
    if (!task) throw httpError(404, 'task not found');
    const canDelete = task.project_owner_id === req.user.id || req.user.role === 'admin';
    if (!canDelete) throw httpError(403, 'only the project owner or admin can delete this task');

    await pool.query('UPDATE project_tasks SET deleted_at = NOW() WHERE id = ?', [task.id]);
    await pool.query('INSERT INTO task_history (task_id, actor_id, event, detail) VALUES (?,?,?,?)',
      [task.id, req.user.id, 'deleted', task.title_en.slice(0, 400)]);
    await audit(req.user.id, 'task', task.id, 'deleted', { title_en: task.title_en }, null, req.ip);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// Milestones are portfolio-governance data (they drive the timeline and the
// project health signal), so creation is restricted to the same roles that may
// open a project — not every agent working the board.
projectsRouter.post('/:id/milestones', requireRole('admin', 'dept_head', 'ict_manager', 'section_manager'), async (req, res, next) => {
  try {
    const { nameEn, nameAr, plannedDate, status } = req.body || {};
    const en = (nameEn || '').trim();
    if (!en) throw httpError(400, 'milestone name required');
    // Mirror EN into AR when no Arabic name is supplied, matching POST /.
    const ar = (nameAr || '').trim() || en;
    if (!plannedDate || !/^\d{4}-\d{2}-\d{2}$/.test(plannedDate)) throw httpError(400, 'plannedDate must be YYYY-MM-DD');
    const st = ['done', 'risk', 'pending'].includes(status) ? status : 'pending';
    const [[project]] = await pool.query(
      "SELECT * FROM projects WHERE id = ? AND status NOT IN ('completed','closed') AND deleted_at IS NULL", [req.params.id]);
    if (!project) throw httpError(404, 'active project not found');
    const [ins] = await pool.query(
      'INSERT INTO project_milestones (project_id, name_en, name_ar, planned_date, status) VALUES (?,?,?,?,?)',
      [project.id, en, ar, plannedDate, st]);
    await audit(req.user.id, 'project', project.id, 'milestone_added', null,
      { milestone: ins.insertId, name: en, plannedDate, status: st }, req.ip);
    if (project.owner_id !== req.user.id) {
      await notify(project.owner_id,
        `Milestone added to "${project.name_en}": ${en} (${plannedDate})`,
        `تمت إضافة معلم لمشروع «${project.name_ar}»: ${ar} (${plannedDate})`);
    }
    res.status(201).json({ id: ins.insertId });
  } catch (e) { next(e); }
});

/* ---- phases / WBS ---- */
// Same authority as editing the project (owner or admin) — a phase is
// structural to the project's plan, not something any board contributor
// should be able to reshape.
projectsRouter.post('/:id/phases', async (req, res, next) => {
  try {
    const project = await requireProjectEditAuthority(req.params.id, req.user.id, req.user.role);
    const { nameEn, nameAr, plannedStart, plannedEnd } = req.body || {};
    const en = (nameEn || '').trim();
    if (!en) throw httpError(400, 'phase name required');
    const ar = (nameAr || '').trim() || en;

    const [[{ maxSeq }]] = await pool.query(
      'SELECT COALESCE(MAX(sequence), 0) AS maxSeq FROM project_phases WHERE project_id = ?', [project.id]);
    const [ins] = await pool.query(
      'INSERT INTO project_phases (project_id, name_en, name_ar, sequence, planned_start, planned_end) VALUES (?,?,?,?,?,?)',
      [project.id, en, ar, maxSeq + 1, plannedStart || null, plannedEnd || null]);
    await audit(req.user.id, 'project_phase', ins.insertId, 'created', null, { name: en, sequence: maxSeq + 1 }, req.ip);
    res.status(201).json({ id: ins.insertId, sequence: maxSeq + 1 });
  } catch (e) { next(e); }
});

projectsRouter.put('/phases/:phaseId', async (req, res, next) => {
  try {
    const [[phase]] = await pool.query('SELECT * FROM project_phases WHERE id = ?', [req.params.phaseId]);
    if (!phase) throw httpError(404, 'phase not found');
    await requireProjectEditAuthority(phase.project_id, req.user.id, req.user.role);
    const { nameEn, nameAr, plannedStart, plannedEnd, status } = req.body || {};
    const statuses = ['not_started', 'in_progress', 'completed'];

    const next_ = {
      name_en: nameEn !== undefined ? (nameEn.trim() || phase.name_en) : phase.name_en,
      name_ar: nameAr !== undefined ? (nameAr.trim() || phase.name_ar) : phase.name_ar,
      planned_start: plannedStart !== undefined ? (plannedStart || null) : phase.planned_start,
      planned_end: plannedEnd !== undefined ? (plannedEnd || null) : phase.planned_end,
      status: statuses.includes(status) ? status : phase.status,
    };
    await pool.query(
      'UPDATE project_phases SET name_en=?, name_ar=?, planned_start=?, planned_end=?, status=? WHERE id = ?',
      [next_.name_en, next_.name_ar, next_.planned_start, next_.planned_end, next_.status, phase.id]);
    await audit(req.user.id, 'project_phase', phase.id, 'updated', { status: phase.status }, { status: next_.status }, req.ip);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// Delete a phase — tasks already assigned to it are unlinked (phase_id
// set NULL), never deleted, and remaining phases are re-sequenced
// contiguously so WBS numbering (computed from sequence, never stored)
// stays gap-free.
projectsRouter.delete('/phases/:phaseId', async (req, res, next) => {
  try {
    const [[phase]] = await pool.query('SELECT * FROM project_phases WHERE id = ?', [req.params.phaseId]);
    if (!phase) throw httpError(404, 'phase not found');
    await requireProjectEditAuthority(phase.project_id, req.user.id, req.user.role);

    await tx(async (conn) => {
      await conn.query('UPDATE project_tasks SET phase_id = NULL WHERE phase_id = ?', [phase.id]);
      await conn.query('DELETE FROM project_phases WHERE id = ?', [phase.id]);
      const [rest] = await conn.query(
        'SELECT id FROM project_phases WHERE project_id = ? ORDER BY sequence', [phase.project_id]);
      for (let i = 0; i < rest.length; i += 1) {
        await conn.query('UPDATE project_phases SET sequence = ? WHERE id = ?', [i + 1, rest[i].id]);
      }
    });
    await audit(req.user.id, 'project_phase', phase.id, 'deleted', { name: phase.name_en }, null, req.ip);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

projectsRouter.post('/:id/escalate', requireRole('admin', 'dept_head', 'agent', 'ict_manager', 'section_manager'), async (req, res, next) => {
  try {
    const { reason, to, cc, assignedTo } = req.body || {};
    if (!reason?.trim()) throw httpError(400, 'reason required');
    const [[project]] = await pool.query(
      "SELECT * FROM projects WHERE id = ? AND status NOT IN ('completed','closed') AND deleted_at IS NULL", [req.params.id]);
    if (!project) throw httpError(404, 'active project not found');
    const assignee = assignedTo != null ? await requireActiveUser(assignedTo, 'assignee') : null;
    const [ins] = await pool.query(
      'INSERT INTO project_escalations (project_id, raised_by, email_to, email_cc, reason, assigned_to) VALUES (?,?,?,?,?,?)',
      [project.id, req.user.id, to || null, cc || null, reason.trim(), assignee?.id ?? null]);
    // Existing fixed manager notification list, unchanged — the assignee
    // (if any) is notified in addition, not instead of, these recipients.
    const [managers] = await pool.query(
      "SELECT id FROM users WHERE (role = 'admin' OR (role = 'dept_head' AND dept_code IN ('EITD','SPMO')) OR id = ?) AND active = 1", [project.owner_id]);
    for (const m of managers) {
      if (m.id !== req.user.id) await notify(m.id,
        `🔺 Escalation on "${project.name_en}" (#${project.legacy_no ?? project.code}): ${reason.trim()}`,
        `🔺 تصعيد على «${project.name_ar}»: ${reason.trim()}`);
    }
    if (assignee && assignee.id !== req.user.id && !managers.some((m) => m.id === assignee.id)) {
      await notify(assignee.id,
        `🔺 You were assigned an escalation on "${project.name_en}" (#${project.legacy_no ?? project.code}): ${reason.trim()}`,
        `🔺 أُسندت إليك تصعيد على «${project.name_ar}»: ${reason.trim()}`);
    }
    await audit(req.user.id, 'project', project.id, 'escalated', null, { reason, to, cc, assignedTo: assignee?.id ?? null }, req.ip);
    res.status(201).json({ id: ins.insertId });
  } catch (e) { next(e); }
});

// Reassign (or first-assign) an escalation. Same actionable-work-item
// authority as who may resolve one — not the broader escalate role list —
// since assignment is a triage action on an already-open item.
projectsRouter.post('/escalations/:id/assign', async (req, res, next) => {
  try {
    const { userId } = req.body || {};
    const [[esc]] = await pool.query(
      `SELECT e.*, p.owner_id, p.name_en AS project_name_en, p.name_ar AS project_name_ar, p.code AS project_code
       FROM project_escalations e JOIN projects p ON p.id = e.project_id WHERE e.id = ?`, [req.params.id]);
    if (!esc) throw httpError(404, 'escalation not found');
    const canManage = req.user.role === 'admin' || req.user.id === esc.owner_id;
    if (!canManage) throw httpError(403, 'only the project owner or admin can assign this escalation');
    if (esc.state === 'closed') throw httpError(400, 'escalation is resolved');
    const assignee = await requireActiveUser(userId, 'assignee');

    await pool.query('UPDATE project_escalations SET assigned_to = ? WHERE id = ?', [assignee.id, esc.id]);
    await audit(req.user.id, 'project_escalation', esc.id, 'assigned', { assigned_to: esc.assigned_to }, { assigned_to: assignee.id }, req.ip);
    if (assignee.id !== req.user.id) {
      await notify(assignee.id,
        `🔺 You were assigned an escalation on "${esc.project_name_en}" (${esc.project_code})`,
        `🔺 أُسندت إليك تصعيد على «${esc.project_name_ar}» (${esc.project_code})`);
    }
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// Comment on an escalation. Mirrors POST /tasks/:taskId/comments exactly —
// same trim/empty/locked-when-terminal guard, same write shape.
projectsRouter.post('/escalations/:id/comments', async (req, res, next) => {
  try {
    const { body } = req.body || {};
    if (!body?.trim()) throw httpError(400, 'body required');
    const [[esc]] = await pool.query(
      `SELECT e.*, p.name_en AS project_name_en, p.name_ar AS project_name_ar, p.code AS project_code
       FROM project_escalations e JOIN projects p ON p.id = e.project_id WHERE e.id = ?`, [req.params.id]);
    if (!esc) throw httpError(404, 'escalation not found');
    if (esc.state === 'closed') throw httpError(400, 'escalation is resolved');

    await pool.query('INSERT INTO escalation_comments (escalation_id, author_id, body) VALUES (?,?,?)',
      [esc.id, req.user.id, body.trim()]);
    await audit(req.user.id, 'project_escalation', esc.id, 'commented', null, { body: body.trim() }, req.ip);

    const recipients = new Set([esc.assigned_to, esc.raised_by].filter((id) => id && id !== req.user.id));
    for (const id of recipients) {
      await notify(id,
        `💬 New comment on the escalation for "${esc.project_name_en}" (${esc.project_code})`,
        `💬 تعليق جديد على تصعيد «${esc.project_name_ar}» (${esc.project_code})`);
    }
    res.status(201).json({ ok: true });
  } catch (e) { next(e); }
});

// Resolve an escalation. Only the assignee, the project owner, or admin —
// not the broader escalate-creation role list.
projectsRouter.post('/escalations/:id/resolve', async (req, res, next) => {
  try {
    const [[esc]] = await pool.query(
      `SELECT e.*, p.owner_id, p.name_en AS project_name_en, p.name_ar AS project_name_ar, p.code AS project_code
       FROM project_escalations e JOIN projects p ON p.id = e.project_id WHERE e.id = ?`, [req.params.id]);
    if (!esc) throw httpError(404, 'escalation not found');
    const canResolve = req.user.role === 'admin' || req.user.id === esc.owner_id || req.user.id === esc.assigned_to;
    if (!canResolve) throw httpError(403, 'only the assignee, project owner, or admin can resolve this escalation');
    if (esc.state === 'closed') throw httpError(400, 'escalation is already resolved');

    await pool.query(
      "UPDATE project_escalations SET state = 'closed', resolved_at = NOW(), resolved_by = ? WHERE id = ?",
      [req.user.id, esc.id]);
    await audit(req.user.id, 'project_escalation', esc.id, 'resolved', { state: 'open' }, { state: 'closed' }, req.ip);
    if (esc.raised_by !== req.user.id) {
      await notify(esc.raised_by,
        `✓ Your escalation on "${esc.project_name_en}" (${esc.project_code}) was resolved`,
        `✓ تم حل تصعيدك على «${esc.project_name_ar}» (${esc.project_code})`);
    }
    res.json({ ok: true });
  } catch (e) { next(e); }
});

/* --------------------------- project governance --------------------------
   Risks, Issues, Actions, Decisions, Change Requests. All five share one
   write-authority rule (project owner or admin — same as editing the
   project itself, see PUT /:id) and one read rule (anyone who can already
   see the project, since GET /:id already scopes visibility upstream —
   these routes trust the caller has a legitimate project id, matching how
   escalations/documents/tasks work today: no separate re-check here). */

async function requireProjectEditAuthority(projectId, userId, role) {
  const [[project]] = await pool.query('SELECT * FROM projects WHERE id = ? AND deleted_at IS NULL', [projectId]);
  if (!project) throw httpError(404, 'project not found');
  if (project.owner_id !== userId && role !== 'admin') throw httpError(403, 'only the project owner or admin can manage governance items');
  return project;
}

/* ---- risks ---- */
projectsRouter.post('/:id/risks', async (req, res, next) => {
  try {
    const project = await requireProjectEditAuthority(req.params.id, req.user.id, req.user.role);
    const { title, description, probability, impact, ownerId, mitigation, contingency } = req.body || {};
    if (!title?.trim()) throw httpError(400, 'title required');
    const owner = await requireActiveUser(ownerId ?? req.user.id, 'owner');
    const levels = ['low', 'medium', 'high'];
    const prob = levels.includes(probability) ? probability : 'medium';
    const imp = levels.includes(impact) ? impact : 'medium';

    const [ins] = await pool.query(
      `INSERT INTO project_risks (project_id, title, description, probability, impact, owner_id, mitigation, contingency, created_by)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [project.id, title.trim(), description?.trim() || null, prob, imp, owner.id,
        mitigation?.trim() || null, contingency?.trim() || null, req.user.id]);
    await audit(req.user.id, 'project_risk', ins.insertId, 'created', null, { title, probability: prob, impact: imp }, req.ip);
    res.status(201).json({ id: ins.insertId });
  } catch (e) { next(e); }
});

projectsRouter.put('/risks/:riskId', async (req, res, next) => {
  try {
    const [[risk]] = await pool.query('SELECT * FROM project_risks WHERE id = ?', [req.params.riskId]);
    if (!risk) throw httpError(404, 'risk not found');
    await requireProjectEditAuthority(risk.project_id, req.user.id, req.user.role);
    const { title, description, probability, impact, ownerId, mitigation, contingency, status } = req.body || {};
    const levels = ['low', 'medium', 'high'];
    const statuses = ['open', 'mitigated', 'closed'];
    const ownerRowId = ownerId !== undefined ? (await requireActiveUser(ownerId, 'owner')).id : risk.owner_id;

    const next_ = {
      title: title !== undefined ? (title.trim() || risk.title) : risk.title,
      description: description !== undefined ? (description?.trim() || null) : risk.description,
      probability: levels.includes(probability) ? probability : risk.probability,
      impact: levels.includes(impact) ? impact : risk.impact,
      owner_id: ownerRowId,
      mitigation: mitigation !== undefined ? (mitigation?.trim() || null) : risk.mitigation,
      contingency: contingency !== undefined ? (contingency?.trim() || null) : risk.contingency,
      status: statuses.includes(status) ? status : risk.status,
    };
    await pool.query(
      `UPDATE project_risks SET title=?, description=?, probability=?, impact=?, owner_id=?, mitigation=?, contingency=?, status=? WHERE id = ?`,
      [next_.title, next_.description, next_.probability, next_.impact, next_.owner_id,
        next_.mitigation, next_.contingency, next_.status, risk.id]);
    await audit(req.user.id, 'project_risk', risk.id, 'updated', { status: risk.status }, { status: next_.status }, req.ip);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

/* ---- issues ---- */
projectsRouter.post('/:id/issues', async (req, res, next) => {
  try {
    const project = await requireProjectEditAuthority(req.params.id, req.user.id, req.user.role);
    const { title, description, severity, impact, ownerId, dueDate, relatedRiskId } = req.body || {};
    if (!title?.trim()) throw httpError(400, 'title required');
    const owner = await requireActiveUser(ownerId ?? req.user.id, 'owner');
    const severities = ['low', 'medium', 'high', 'critical'];
    const sev = severities.includes(severity) ? severity : 'medium';
    if (relatedRiskId != null) {
      const [[risk]] = await pool.query('SELECT id FROM project_risks WHERE id = ? AND project_id = ?', [relatedRiskId, project.id]);
      if (!risk) throw httpError(400, 'related risk not found on this project');
    }

    const [ins] = await pool.query(
      `INSERT INTO project_issues (project_id, title, description, severity, impact, owner_id, due_date, related_risk_id, created_by)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [project.id, title.trim(), description?.trim() || null, sev, impact?.trim() || null, owner.id,
        dueDate || null, relatedRiskId ?? null, req.user.id]);
    await audit(req.user.id, 'project_issue', ins.insertId, 'created', null, { title, severity: sev }, req.ip);
    res.status(201).json({ id: ins.insertId });
  } catch (e) { next(e); }
});

projectsRouter.put('/issues/:issueId', async (req, res, next) => {
  try {
    const [[issue]] = await pool.query('SELECT * FROM project_issues WHERE id = ?', [req.params.issueId]);
    if (!issue) throw httpError(404, 'issue not found');
    await requireProjectEditAuthority(issue.project_id, req.user.id, req.user.role);
    const { title, description, severity, impact, ownerId, dueDate, status, resolution } = req.body || {};
    const severities = ['low', 'medium', 'high', 'critical'];
    const statuses = ['open', 'in_progress', 'resolved', 'closed'];
    const ownerRowId = ownerId !== undefined ? (await requireActiveUser(ownerId, 'owner')).id : issue.owner_id;
    const newStatus = statuses.includes(status) ? status : issue.status;

    const next_ = {
      title: title !== undefined ? (title.trim() || issue.title) : issue.title,
      description: description !== undefined ? (description?.trim() || null) : issue.description,
      severity: severities.includes(severity) ? severity : issue.severity,
      impact: impact !== undefined ? (impact?.trim() || null) : issue.impact,
      owner_id: ownerRowId,
      due_date: dueDate !== undefined ? (dueDate || null) : issue.due_date,
      status: newStatus,
      resolution: resolution !== undefined ? (resolution?.trim() || null) : issue.resolution,
    };
    const resolvedStamp = ['resolved', 'closed'].includes(newStatus) && !['resolved', 'closed'].includes(issue.status)
      ? ', resolved_at = NOW()' : '';
    await pool.query(
      `UPDATE project_issues SET title=?, description=?, severity=?, impact=?, owner_id=?, due_date=?, status=?, resolution=?${resolvedStamp} WHERE id = ?`,
      [next_.title, next_.description, next_.severity, next_.impact, next_.owner_id,
        next_.due_date, next_.status, next_.resolution, issue.id]);
    await audit(req.user.id, 'project_issue', issue.id, 'updated', { status: issue.status }, { status: next_.status }, req.ip);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

/* ---- actions ---- */
projectsRouter.post('/:id/actions', async (req, res, next) => {
  try {
    const project = await requireProjectEditAuthority(req.params.id, req.user.id, req.user.role);
    const { action, ownerId, dueDate, priority, sourceKind, sourceId } = req.body || {};
    if (!action?.trim()) throw httpError(400, 'action required');
    const owner = await requireActiveUser(ownerId ?? req.user.id, 'owner');
    const priorities = ['low', 'medium', 'high'];
    const sourceKinds = ['meeting', 'risk', 'issue', 'decision', 'status_update'];

    const [ins] = await pool.query(
      `INSERT INTO project_actions (project_id, action, owner_id, due_date, priority, source_kind, source_id, created_by)
       VALUES (?,?,?,?,?,?,?,?)`,
      [project.id, action.trim(), owner.id, dueDate || null,
        priorities.includes(priority) ? priority : 'medium',
        sourceKinds.includes(sourceKind) ? sourceKind : null, sourceId ?? null, req.user.id]);
    await audit(req.user.id, 'project_action', ins.insertId, 'created', null, { action }, req.ip);
    res.status(201).json({ id: ins.insertId });
  } catch (e) { next(e); }
});

projectsRouter.put('/actions/:actionId', async (req, res, next) => {
  try {
    const [[act]] = await pool.query('SELECT * FROM project_actions WHERE id = ?', [req.params.actionId]);
    if (!act) throw httpError(404, 'action not found');
    await requireProjectEditAuthority(act.project_id, req.user.id, req.user.role);
    const { action, ownerId, dueDate, priority, status } = req.body || {};
    const priorities = ['low', 'medium', 'high'];
    const statuses = ['open', 'in_progress', 'done', 'cancelled'];
    const ownerRowId = ownerId !== undefined ? (await requireActiveUser(ownerId, 'owner')).id : act.owner_id;
    const newStatus = statuses.includes(status) ? status : act.status;

    const next_ = {
      action: action !== undefined ? (action.trim() || act.action) : act.action,
      owner_id: ownerRowId,
      due_date: dueDate !== undefined ? (dueDate || null) : act.due_date,
      priority: priorities.includes(priority) ? priority : act.priority,
      status: newStatus,
    };
    const completedStamp = newStatus === 'done' && act.status !== 'done' ? ', completed_at = NOW()' : '';
    await pool.query(
      `UPDATE project_actions SET action=?, owner_id=?, due_date=?, priority=?, status=?${completedStamp} WHERE id = ?`,
      [next_.action, next_.owner_id, next_.due_date, next_.priority, next_.status, act.id]);
    await audit(req.user.id, 'project_action', act.id, 'updated', { status: act.status }, { status: next_.status }, req.ip);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

/* ---- decisions ---- */
projectsRouter.post('/:id/decisions', async (req, res, next) => {
  try {
    const project = await requireProjectEditAuthority(req.params.id, req.user.id, req.user.role);
    const { decision, decidedOn, decisionMakerId, rationale, impact, relatedIssueId } = req.body || {};
    if (!decision?.trim()) throw httpError(400, 'decision required');
    if (!decidedOn || !/^\d{4}-\d{2}-\d{2}$/.test(decidedOn)) throw httpError(400, 'decidedOn must be YYYY-MM-DD');
    const maker = await requireActiveUser(decisionMakerId ?? req.user.id, 'decision maker');
    if (relatedIssueId != null) {
      const [[issue]] = await pool.query('SELECT id FROM project_issues WHERE id = ? AND project_id = ?', [relatedIssueId, project.id]);
      if (!issue) throw httpError(400, 'related issue not found on this project');
    }

    const [ins] = await pool.query(
      `INSERT INTO project_decisions (project_id, decision, decided_on, decision_maker_id, rationale, impact, related_issue_id, created_by)
       VALUES (?,?,?,?,?,?,?,?)`,
      [project.id, decision.trim(), decidedOn, maker.id, rationale?.trim() || null,
        impact?.trim() || null, relatedIssueId ?? null, req.user.id]);
    await audit(req.user.id, 'project_decision', ins.insertId, 'created', null, { decision }, req.ip);
    res.status(201).json({ id: ins.insertId });
  } catch (e) { next(e); }
});

/* ---- change requests ---- */
projectsRouter.post('/:id/changes', async (req, res, next) => {
  try {
    const project = await requireProjectEditAuthority(req.params.id, req.user.id, req.user.role);
    const {
      title, description, reason, scopeImpact, scheduleImpact, costImpact, resourceImpact, riskImpact, recommendation,
    } = req.body || {};
    if (!title?.trim()) throw httpError(400, 'title required');

    const [ins] = await pool.query(
      `INSERT INTO project_change_requests
         (project_id, title, description, reason, scope_impact, schedule_impact, cost_impact, resource_impact, risk_impact, recommendation, requested_by)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [project.id, title.trim(), description?.trim() || null, reason?.trim() || null,
        scopeImpact?.trim() || null, scheduleImpact?.trim() || null, costImpact?.trim() || null,
        resourceImpact?.trim() || null, riskImpact?.trim() || null, recommendation?.trim() || null, req.user.id]);
    await audit(req.user.id, 'project_change_request', ins.insertId, 'created', null, { title }, req.ip);
    res.status(201).json({ id: ins.insertId });
  } catch (e) { next(e); }
});

// Submit a draft change request for approval — routes to the project's
// governance approvers (same role-priority lookup used for ticket/
// escalation notifications elsewhere: ict_manager, then dept_head, then
// section_manager, scoped to the project's department).
projectsRouter.post('/changes/:changeId/submit', async (req, res, next) => {
  try {
    const [[cr]] = await pool.query(
      `SELECT cr.*, p.dept_code, p.name_en AS project_name_en, p.name_ar AS project_name_ar, p.owner_id
       FROM project_change_requests cr JOIN projects p ON p.id = cr.project_id WHERE cr.id = ?`, [req.params.changeId]);
    if (!cr) throw httpError(404, 'change request not found');
    await requireProjectEditAuthority(cr.project_id, req.user.id, req.user.role);
    if (cr.status !== 'draft') throw httpError(400, 'only a draft change request can be submitted');

    const [[approver]] = await pool.query(
      "SELECT id FROM users WHERE role IN ('ict_manager','dept_head','section_manager') AND dept_code = ? AND active = 1 ORDER BY FIELD(role,'ict_manager','dept_head','section_manager') LIMIT 1",
      [cr.dept_code]);
    if (!approver) throw httpError(400, 'no eligible approver found for this project\'s department');

    await tx(async (conn) => {
      await conn.query("UPDATE project_change_requests SET status = 'submitted' WHERE id = ?", [cr.id]);
      await conn.query(
        "INSERT INTO approvals (kind, entity_id, requested_by, approver_id) VALUES ('change_request', ?, ?, ?)",
        [cr.id, req.user.id, approver.id]);
    });
    await audit(req.user.id, 'project_change_request', cr.id, 'submitted', { status: 'draft' }, { status: 'submitted' }, req.ip);
    await notify(approver.id,
      `Change request ready for review: "${cr.title}" (${cr.project_name_en})`,
      `طلب تغيير جاهز للمراجعة: «${cr.title}» (${cr.project_name_ar})`);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// Mark an approved change request as implemented — separate from the
// approval decision itself (approvals.js handles approve/reject), this
// just closes the loop once the work described in the CR is actually done.
projectsRouter.post('/changes/:changeId/implement', async (req, res, next) => {
  try {
    const [[cr]] = await pool.query('SELECT * FROM project_change_requests WHERE id = ?', [req.params.changeId]);
    if (!cr) throw httpError(404, 'change request not found');
    await requireProjectEditAuthority(cr.project_id, req.user.id, req.user.role);
    if (cr.status !== 'approved') throw httpError(400, 'only an approved change request can be marked implemented');

    await pool.query("UPDATE project_change_requests SET status = 'implemented', implemented_at = NOW() WHERE id = ?", [cr.id]);
    await audit(req.user.id, 'project_change_request', cr.id, 'implemented', { status: 'approved' }, { status: 'implemented' }, req.ip);
    res.json({ ok: true });
  } catch (e) { next(e); }
});
