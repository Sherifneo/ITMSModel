import express from 'express';
import { mkdir } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import multer from 'multer';
import { pool } from '../db.js';
import { requireAuth, audit, httpError } from '../middleware.js';
import { config } from '../config.js';
import { MAX_ATTACHMENT_BYTES, isAllowedAttachment, safeFileName } from '../rules.js';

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
      const ext = path.extname(file.originalname);
      cb(null, `${Date.now()}-${randomBytes(8).toString('hex')}${ext}`);
    },
  }),
  limits: { fileSize: MAX_ATTACHMENT_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!isAllowedAttachment(file.mimetype)) return cb(httpError(400, 'file type not allowed'));
    cb(null, true);
  },
});

export const tmsTasksRouter = express.Router();
tmsTasksRouter.use(requireAuth);

// PUT /api/tasks/:id/schedule
tmsTasksRouter.put('/:id/schedule', async (req, res, next) => {
  const taskId = req.params.id;
  const { start_at, due_at, primary_assignee_id, force_overlap } = req.body;
  
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // 1. Check current task
    const [taskRows] = await conn.query('SELECT * FROM tasks WHERE id = ? FOR UPDATE', [taskId]);
    if (!taskRows.length) {
      await conn.rollback();
      return res.status(404).json({ error: 'Task not found' });
    }
    const currentTask = taskRows[0];

    // 2. Resolve final values
    const finalStart = start_at !== undefined ? start_at : currentTask.start_at;
    const finalDue = due_at !== undefined ? due_at : currentTask.due_at;

    // Resolve final assignee
    let finalAssignee = primary_assignee_id;
    if (finalAssignee === undefined) {
      const [assignRows] = await conn.query('SELECT user_id FROM task_assignments WHERE task_id = ? AND assignment_role = "primary"', [taskId]);
      if (assignRows.length > 0) finalAssignee = assignRows[0].user_id;
    }

    // 3. Conflict Detection
    if (finalStart && finalDue && finalAssignee && !force_overlap) {
      const [overlapRows] = await conn.query(`
        SELECT t.id, t.title, t.start_at, t.due_at 
        FROM tasks t
        JOIN task_assignments ta ON t.id = ta.task_id
        WHERE ta.user_id = ? 
          AND ta.assignment_role = 'primary'
          AND t.id != ?
          AND t.status NOT IN ('done', 'cancelled')
          AND t.start_at < ? 
          AND t.due_at > ?
      `, [finalAssignee, taskId, finalDue, finalStart]);

      if (overlapRows.length > 0) {
        await conn.rollback();
        return res.status(409).json({ 
          error: 'Conflict detected', 
          conflicts: overlapRows 
        });
      }
    }

    // 4. Update Task Schedule
    if (start_at !== undefined || due_at !== undefined) {
      await conn.query(
        'UPDATE tasks SET start_at = ?, due_at = ? WHERE id = ?',
        [finalStart, finalDue, taskId]
      );
    }

    // 5. Update Assignee
    if (primary_assignee_id !== undefined) {
      // Remove old primary
      await conn.query('DELETE FROM task_assignments WHERE task_id = ? AND assignment_role = "primary"', [taskId]);
      if (primary_assignee_id) {
        await conn.query(
          'INSERT INTO task_assignments (task_id, user_id, assignment_role, assigned_by) VALUES (?, ?, "primary", ?)',
          [taskId, primary_assignee_id, req.user.id]
        );
      }
    }

    // 6. Record History
    await conn.query(
      'INSERT INTO task_history (task_id, user_id, action_type, content) VALUES (?, ?, ?, ?)',
      [taskId, req.user.id, 'schedule_update', 'Task schedule or assignment updated via calendar']
    );

    await conn.commit();
    res.json({ success: true });
  } catch (e) {
    await conn.rollback();
    next(e);
  } finally {
    conn.release();
  }
});
// GET /api/tasks/master-data - Workstreams, Types, Waiting Reasons
tmsTasksRouter.get('/master-data', async (req, res, next) => {
  try {
    const [workstreams] = await pool.query('SELECT * FROM task_workstreams WHERE active = 1');
    const [types] = await pool.query('SELECT * FROM task_types WHERE active = 1');
    const [waitingReasons] = await pool.query('SELECT * FROM task_waiting_reasons WHERE active = 1');
    res.json({ workstreams, types, waitingReasons });
  } catch (e) {
    next(e);
  }
});

// Helper to generate next task number
async function generateTaskNumber(conn) {
  const year = new Date().getFullYear();
  await conn.query(
    `INSERT INTO task_number_sequences (sequence_year, last_number) 
     VALUES (?, 1) ON DUPLICATE KEY UPDATE last_number = last_number + 1`,
    [year]
  );
  const [rows] = await conn.query(
    `SELECT last_number FROM task_number_sequences WHERE sequence_year = ? FOR UPDATE`,
    [year]
  );
  return `TSK-${year}-${String(rows[0].last_number).padStart(4, '0')}`;
}

// POST /api/tasks - Create Task
tmsTasksRouter.post('/', async (req, res, next) => {
  const {
    title, description, project_id, kanban_task_id, parent_task_id,
    workstream_id, task_type_id, priority, department_code,
    estimated_minutes, start_at, due_at, all_day, tags, primary_assignee_id
  } = req.body;

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const task_number = await generateTaskNumber(conn);
    let root_task_id = null;
    let hierarchy_level = 0;

    if (parent_task_id) {
      const [parent] = await conn.query('SELECT root_task_id, id, hierarchy_level FROM tasks WHERE id = ?', [parent_task_id]);
      if (parent.length > 0) {
        root_task_id = parent[0].root_task_id || parent[0].id;
        hierarchy_level = parent[0].hierarchy_level + 1;
      }
    }

    let finalAssignee = primary_assignee_id;
    let managerId = req.user.id;
    
    if (project_id) {
      const [projRows] = await conn.query('SELECT owner_id FROM projects WHERE id = ?', [project_id]);
      if (projRows.length > 0) {
        managerId = projRows[0].owner_id;
        if (!finalAssignee) finalAssignee = projRows[0].owner_id;
      }
    } else {
      if (!finalAssignee) finalAssignee = req.user.id;
    }

    const [result] = await conn.query(
      `INSERT INTO tasks 
        (task_number, project_id, department_code, kanban_task_id, parent_task_id, root_task_id, hierarchy_level,
         title, description, workstream_id, task_type_id, priority, status, creator_id, manager_id,
         estimated_minutes, start_at, due_at, all_day)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'started', ?, ?, ?, ?, ?, ?)`,
      [
        task_number, project_id || null, department_code || null, kanban_task_id || null, 
        parent_task_id || null, root_task_id, hierarchy_level,
        title, description, workstream_id || null, task_type_id || null, priority || 'medium',
        req.user.id, managerId, estimated_minutes || null, start_at || null, due_at || null, all_day ? 1 : 0
      ]
    );

    const taskId = result.insertId;

    if (finalAssignee) {
      await conn.query(
        `INSERT INTO task_assignments (task_id, user_id, assignment_role, assigned_by)
         VALUES (?, ?, 'primary', ?)`,
        [taskId, finalAssignee, req.user.id]
      );
    }

    if (tags && Array.isArray(tags)) {
      for (const tagName of tags) {
        await conn.query('INSERT IGNORE INTO tags (name) VALUES (?)', [tagName]);
        const [tagRows] = await conn.query('SELECT id FROM tags WHERE name = ?', [tagName]);
        if (tagRows.length > 0) {
          await conn.query('INSERT IGNORE INTO task_tags (task_id, tag_id) VALUES (?, ?)', [taskId, tagRows[0].id]);
        }
      }
    }

    await conn.query(
      `INSERT INTO task_status_history (task_id, new_status, changed_by, reason)
       VALUES (?, 'started', ?, 'Task created')`,
      [taskId, req.user.id]
    );
    
    await conn.query(
      `INSERT INTO task_activity (task_id, user_id, activity_type, new_value)
       VALUES (?, ?, 'TASK_CREATED', 'started')`,
      [taskId, req.user.id]
    );

    await conn.commit();
    res.status(201).json({ id: taskId, task_number });
  } catch (e) {
    await conn.rollback();
    next(e);
  } finally {
    conn.release();
  }
});

// GET /api/tasks - List tasks
tmsTasksRouter.get('/', async (req, res, next) => {
  try {
    const { project_id, manager_id, assigned_user, status, department_code, date_from, date_to } = req.query;
    let sql = `
      SELECT t.id, t.task_number, t.title, t.status, t.priority, t.progress, 
             t.due_at, t.start_at, t.due_at AS due_date, t.start_at AS start_date,
             t.created_at, t.project_id, t.kanban_task_id,
             p.name_en as project_name, 
             m.name_en as manager_name,
             (SELECT user_id FROM task_assignments ta WHERE ta.task_id = t.id AND ta.assignment_role = 'primary' LIMIT 1) as primary_assignee_id,
             (SELECT GROUP_CONCAT(u.name_en) 
              FROM task_assignments ta 
              JOIN users u ON ta.user_id = u.id 
              WHERE ta.task_id = t.id AND ta.assignment_role = 'primary') as primary_assignee
      FROM tasks t
      LEFT JOIN projects p ON t.project_id = p.id
      JOIN users m ON t.manager_id = m.id
      WHERE 1=1
    `;
    const params = [];
    if (project_id) { sql += ' AND t.project_id = ?'; params.push(project_id); }
    if (manager_id) { sql += ' AND t.manager_id = ?'; params.push(manager_id); }
    if (status) { sql += ' AND t.status = ?'; params.push(status); }
    if (department_code) { sql += ' AND t.department_code = ?'; params.push(department_code); }
    if (date_from) { sql += ' AND (t.start_at >= ? OR t.due_at >= ?)'; params.push(date_from, date_from); }
    if (date_to) { sql += ' AND (t.start_at <= ? OR t.due_at <= ?)'; params.push(date_to, date_to); }
    if (assigned_user) {
      sql += ' AND t.id IN (SELECT task_id FROM task_assignments WHERE user_id = ?)';
      params.push(assigned_user);
    }
    
    sql += ' ORDER BY t.created_at DESC LIMIT 100';

    const [rows] = await pool.query(sql, params);
    res.json({ tasks: rows });
  } catch (e) {
    next(e);
  }
});

// GET /api/tasks/:id - Task Detail
tmsTasksRouter.get('/:id', async (req, res, next) => {
  try {
    const [taskRows] = await pool.query(`
      SELECT t.*, 
             p.name_en as project_name,
             m.name_en as manager_name,
             w.name_en as workstream_name,
             ty.name_en as task_type_name
      FROM tasks t
      LEFT JOIN projects p ON t.project_id = p.id
      JOIN users m ON t.manager_id = m.id
      LEFT JOIN task_workstreams w ON t.workstream_id = w.id
      LEFT JOIN task_types ty ON t.task_type_id = ty.id
      WHERE t.id = ?
    `, [req.params.id]);

    if (!taskRows.length) return res.status(404).json({ error: 'Task not found' });
    const task = taskRows[0];

    const [assignments] = await pool.query(`
      SELECT ta.*, u.name_en, u.email 
      FROM task_assignments ta
      JOIN users u ON ta.user_id = u.id
      WHERE ta.task_id = ?
    `, [task.id]);
    
    const [subtasks] = await pool.query('SELECT id, task_number, title, status, progress, due_at as due_date FROM tasks WHERE parent_task_id = ?', [task.id]);
    const [dependencies] = await pool.query(`
      SELECT td.*, t.task_number as depends_on_task_number, t.title as depends_on_title, t.status as depends_on_status
      FROM task_dependencies td
      JOIN tasks t ON td.depends_on_task_id = t.id
      WHERE td.task_id = ?
    `, [task.id]);

    const [tags] = await pool.query(`
      SELECT t.id, t.name, t.color
      FROM task_tags tt
      JOIN tags t ON tt.tag_id = t.id
      WHERE tt.task_id = ?
    `, [task.id]);

    res.json({ task, assignments, subtasks, dependencies, tags });
  } catch (e) {
    next(e);
  }
});

// PUT /api/tasks/:id/status
tmsTasksRouter.put('/:id/status', async (req, res, next) => {
  const taskId = req.params.id;
  const { new_status, reason, waiting_reason_id, waiting_reason_text, expected_resume_date } = req.body;
  
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [taskRows] = await conn.query('SELECT status, project_id FROM tasks WHERE id = ? FOR UPDATE', [taskId]);
    if (!taskRows.length) throw new Error('Task not found');
    const oldStatus = taskRows[0].status;
    const validStatuses = new Set(['started', 'in_progress', 'waiting', 'review', 'completed']);
    const allowedTransitions = {
      started: ['in_progress'],
      in_progress: ['started', 'waiting', 'review'],
      waiting: ['started', 'in_progress'],
      review: ['in_progress', 'completed'],
      completed: ['in_progress'],
    };
    if (!validStatuses.has(new_status) || !allowedTransitions[oldStatus].includes(new_status)) {
      throw httpError(400, `Invalid task status transition: ${oldStatus} -> ${new_status}`);
    }

    // Check mandatory dependencies if moving to In Progress or Completed
    if (new_status === 'in_progress' || new_status === 'review' || new_status === 'completed') {
      const [deps] = await conn.query(`
        SELECT td.depends_on_task_id, t.status 
        FROM task_dependencies td
        JOIN tasks t ON td.depends_on_task_id = t.id
        WHERE td.task_id = ? AND td.dependency_type = 'blocks'
      `, [taskId]);
      
      const openDeps = deps.filter(d => d.status !== 'completed');
      if (openDeps.length > 0) {
        throw new Error('Cannot change status: Mandatory dependencies are not completed.');
      }
    }

    let updateSql = 'UPDATE tasks SET status = ?';
    const params = [new_status];

    if (new_status === 'waiting') {
      if (!waiting_reason_id && !waiting_reason_text) throw new Error('Waiting reason is required');
      updateSql += ', waiting_reason_id = ?, waiting_reason_text = ?, waiting_since = NOW(), expected_resume_date = ?';
      params.push(waiting_reason_id || null, waiting_reason_text || null, expected_resume_date || null);
    } else if (new_status === 'completed') {
      updateSql += ', completed_at = NOW(), completed_by = ?, completion_comment = ?, progress = 100';
      params.push(req.user.id, reason || null);
    }

    updateSql += ' WHERE id = ?';
    params.push(taskId);

    await conn.query(updateSql, params);

    await conn.query(
      `INSERT INTO task_status_history (task_id, old_status, new_status, changed_by, reason) VALUES (?, ?, ?, ?, ?)`,
      [taskId, oldStatus, new_status, req.user.id, reason || null]
    );

    await conn.query(
      `INSERT INTO task_activity (task_id, user_id, activity_type, old_value, new_value) VALUES (?, ?, 'STATUS_CHANGED', ?, ?)`,
      [taskId, req.user.id, oldStatus, new_status]
    );

    await conn.commit();
    res.json({ ok: true, status: new_status });
  } catch (e) {
    await conn.rollback();
    res.status(400).json({ error: e.message });
  } finally {
    await conn.release();
  }
});

// GET /api/tasks/:id/timeline
tmsTasksRouter.get('/:id/timeline', async (req, res, next) => {
  try {
    const taskId = req.params.id;
    
    // In some older versions, tms_task_comments may not exist yet, 
    // but we assume it does based on the spec. If it throws, we can handle it.
    let comments = [];
    try {
      const [cRows] = await pool.query(`
        SELECT 'comment' as type, c.id, c.body as content, c.created_at, u.name_en as user_name
        FROM tms_task_comments c
        JOIN users u ON c.author_id = u.id
        WHERE c.task_id = ?
      `, [taskId]);
      comments = cRows;
    } catch (err) {
      // ignore if table missing
    }

    const [history] = await pool.query(`
      SELECT 'history' as type, h.id, h.old_status, h.new_status, h.reason as content, h.created_at, u.name_en as user_name
      FROM task_status_history h
      JOIN users u ON h.changed_by = u.id
      WHERE h.task_id = ?
    `, [taskId]);

    const timeline = [...comments, ...history].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    res.json({ timeline });
  } catch(e) { next(e); }
});

// POST /api/tasks/:id/comments
tmsTasksRouter.post('/:id/comments', async (req, res, next) => {
  try {
    const taskId = req.params.id;
    const { comment } = req.body;
    if (!comment) return res.status(400).json({ error: 'Comment required' });

    const [result] = await pool.query(`
      INSERT INTO tms_task_comments (task_id, author_id, body) VALUES (?, ?, ?)
    `, [taskId, req.user.id, comment]);

    res.json({ id: result.insertId });
  } catch(e) { next(e); }
});

// POST /api/tasks/:id/assignments
tmsTasksRouter.post('/:id/assignments', async (req, res, next) => {
  try {
    const taskId = req.params.id;
    const { user_id, assignment_role } = req.body;
    if (!user_id || !assignment_role) return res.status(400).json({ error: 'user_id and assignment_role required' });

    await pool.query(`
      INSERT INTO task_assignments (task_id, user_id, assignment_role, assigned_by)
      VALUES (?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE assignment_role = ?
    `, [taskId, user_id, assignment_role, req.user.id, assignment_role]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// PUT /api/tasks/:id - General Edit
tmsTasksRouter.put('/:id', async (req, res, next) => {
  const taskId = req.params.id;
  const { title, description, start_at, due_at, primary_assignee_id, priority, project_id, kanban_task_id } = req.body;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [taskRows] = await conn.query('SELECT * FROM tasks WHERE id = ? FOR UPDATE', [taskId]);
    if (!taskRows.length) throw httpError(404, 'Task not found');
    
    const updates = [];
    const params = [];
    if (title !== undefined) { updates.push('title = ?'); params.push(title); }
    if (description !== undefined) { updates.push('description = ?'); params.push(description); }
    if (start_at !== undefined) { updates.push('start_at = ?'); params.push(start_at); }
    if (due_at !== undefined) { updates.push('due_at = ?'); params.push(due_at); }
    if (priority !== undefined) { updates.push('priority = ?'); params.push(priority); }
    if (project_id !== undefined) { updates.push('project_id = ?'); params.push(project_id); }
    if (kanban_task_id !== undefined) { updates.push('kanban_task_id = ?'); params.push(kanban_task_id); }

    if (updates.length > 0) {
      params.push(taskId);
      await conn.query(`UPDATE tasks SET ${updates.join(', ')} WHERE id = ?`, params);
    }

    if (primary_assignee_id !== undefined) {
      await conn.query('DELETE FROM task_assignments WHERE task_id = ? AND assignment_role = "primary"', [taskId]);
      if (primary_assignee_id) {
        await conn.query(
          'INSERT INTO task_assignments (task_id, user_id, assignment_role, assigned_by) VALUES (?, ?, "primary", ?)',
          [taskId, primary_assignee_id, req.user.id]
        );
      }
    }

    await conn.query(
      'INSERT INTO task_activity (task_id, user_id, activity_type, new_value) VALUES (?, ?, ?, ?)',
      [taskId, req.user.id, 'TASK_EDITED', 'Task details updated']
    );

    await conn.commit();
    res.json({ ok: true });
  } catch (e) {
    if (conn) await conn.rollback();
    next(e);
  } finally {
    if (conn) conn.release();
  }
});

/* ------------------------------ attachments ----------------------------- */

tmsTasksRouter.get('/:id/attachments', async (req, res, next) => {
  try {
    const [attachments] = await pool.query(
      'SELECT id, file_name, mime_type, file_size, uploader_id, created_at FROM tms_task_attachments WHERE task_id = ?',
      [req.params.id]
    );
    res.json({ attachments });
  } catch (e) { next(e); }
});

tmsTasksRouter.post('/:id/attachments', (req, res, next) => {
  upload.single('file')(req, res, async (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') return next(httpError(400, 'file exceeds the 10MB limit'));
      return next(err.status ? err : httpError(400, 'upload failed'));
    }
    try {
      const taskId = req.params.id;
      const fileName = safeFileName(req.file.originalname);
      const [ins] = await pool.query(
        `INSERT INTO tms_task_attachments (task_id, uploader_id, file_name, mime_type, file_size, storage_path)
         VALUES (?,?,?,?,?,?)`,
        [taskId, req.user.id, fileName, req.file.mimetype, req.file.size, path.basename(req.file.path)]
      );
      
      await pool.query(
        'INSERT INTO task_activity (task_id, user_id, activity_type, new_value) VALUES (?, ?, ?, ?)',
        [taskId, req.user.id, 'ATTACHMENT_ADDED', fileName.slice(0, 400)]
      );

      res.status(201).json({
        attachment: {
          id: ins.insertId, file_name: fileName, mime_type: req.file.mimetype,
          size_bytes: req.file.size, uploader_id: req.user.id, created_at: new Date(),
        },
      });
    } catch (e) { next(e); }
  });
});

tmsTasksRouter.get('/:id/attachments/:attachmentId/download', async (req, res, next) => {
  try {
    const [[att]] = await pool.query(
      'SELECT * FROM tms_task_attachments WHERE id = ? AND task_id = ?',
      [req.params.attachmentId, req.params.id]
    );
    if (!att) throw httpError(404, 'attachment not found');

    const full = path.resolve(config.uploadDir, path.basename(att.storage_path));
    if (!full.startsWith(path.resolve(config.uploadDir))) throw httpError(400, 'invalid storage path');
    
    res.setHeader('Content-Length', att.file_size);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(att.file_name)}`);
    
    const stream = createReadStream(full);
    stream.on('error', () => next(httpError(404, 'stored file is missing')));
    stream.pipe(res);
  } catch (e) { next(e); }
});



// DELETE /api/tasks/:id
tmsTasksRouter.delete('/:id', async (req, res, next) => {
  const taskId = req.params.id;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [taskRows] = await conn.query('SELECT creator_id, manager_id FROM tasks WHERE id = ? FOR UPDATE', [taskId]);
    if (!taskRows.length) throw httpError(404, 'Task not found');
    const task = taskRows[0];

    if (req.user.role !== 'admin' && req.user.id !== task.creator_id && req.user.id !== task.manager_id) {
      throw httpError(403, 'Not authorized to delete this task');
    }

    await conn.query('DELETE FROM task_assignments WHERE task_id = ?', [taskId]);
    await conn.query('DELETE FROM task_dependencies WHERE task_id = ? OR depends_on_task_id = ?', [taskId, taskId]);
    await conn.query('DELETE FROM tms_task_comments WHERE task_id = ?', [taskId]);
    await conn.query('DELETE FROM task_activity WHERE task_id = ?', [taskId]);
      await conn.query('DELETE FROM task_status_history WHERE task_id = ?', [taskId]);
    await conn.query('DELETE FROM tms_task_attachments WHERE task_id = ?', [taskId]);
    await conn.query('DELETE FROM task_tags WHERE task_id = ?', [taskId]);
    
    await conn.query('DELETE FROM tasks WHERE id = ?', [taskId]);

    await conn.commit();
    res.json({ ok: true });
  } catch (e) {
    await conn.rollback();
    next(e);
  } finally {
    conn.release();
  }
});
