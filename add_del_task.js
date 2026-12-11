const fs = require('fs');
const content = fs.readFileSync('backend/src/routes/tasks.js', 'utf8');

const routeStr = `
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
    await conn.query('DELETE FROM task_dependencies WHERE dependent_task_id = ? OR depends_on_task_id = ?', [taskId, taskId]);
    await conn.query('DELETE FROM tms_task_comments WHERE task_id = ?', [taskId]);
    await conn.query('DELETE FROM tms_task_history WHERE task_id = ?', [taskId]);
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

module.exports = tmsTasksRouter;
`;

const updated = content.replace('module.exports = tmsTasksRouter;', routeStr);
fs.writeFileSync('backend/src/routes/tasks.js', updated, 'utf8');
