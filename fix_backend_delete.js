const fs = require('fs');
let code = fs.readFileSync('backend/src/routes/tasks.js', 'utf8');

const target = "await conn.query('DELETE FROM tms_task_history WHERE task_id = ?', [taskId]);";
const replacement = `await conn.query('DELETE FROM tms_task_history WHERE task_id = ?', [taskId]);
      await conn.query('DELETE FROM task_activity WHERE task_id = ?', [taskId]);
      await conn.query('DELETE FROM task_history WHERE task_id = ?', [taskId]);
      await conn.query('DELETE FROM task_status_history WHERE task_id = ?', [taskId]);`;

code = code.replace(target, replacement);
fs.writeFileSync('backend/src/routes/tasks.js', code);
