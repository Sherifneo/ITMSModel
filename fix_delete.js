const fs = require('fs');
let code = fs.readFileSync('backend/src/routes/tasks.js', 'utf8');

code = code.replace(/DELETE FROM task_dependencies WHERE dependent_task_id = \? OR depends_on_task_id = \?/, 
  'DELETE FROM task_dependencies WHERE task_id = ? OR depends_on_task_id = ?');

fs.writeFileSync('backend/src/routes/tasks.js', code);
