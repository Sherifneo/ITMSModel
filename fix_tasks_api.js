const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'backend', 'src', 'routes', 'tasks.js');
let content = fs.readFileSync(filePath, 'utf8');

const correctBlock = `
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
      await conn.query(\`UPDATE tasks SET \${updates.join(', ')} WHERE id = ?\`, params);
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
`;

const startIndex = content.indexOf('    `, [taskId, user_id, assignment_role, req.user.id, assignment_role]);');
if (startIndex === -1) {
  console.log('Failed to find start index');
  process.exit(1);
}
let startBlock = content.substring(0, content.indexOf('});', startIndex) + 3);

const endIndex = content.indexOf('    const [attachments] = await pool.query(');
if (endIndex === -1) {
  console.log('Failed to find end index');
  process.exit(1);
}
let endBlock = content.substring(endIndex);

let newContent = startBlock + '\n' + correctBlock + endBlock;

fs.writeFileSync(filePath, newContent);
console.log('Successfully fixed tasks.js');
