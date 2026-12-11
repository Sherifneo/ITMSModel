const fs = require('fs');
let code = fs.readFileSync('backend/src/routes/tasks.js', 'utf8');

// Remove tms_task_history
code = code.replace(/await conn\.query\('DELETE FROM tms_task_history WHERE task_id = \?', \[taskId\]\);\n\s*/g, '');

// Remove task_history
code = code.replace(/await conn\.query\('DELETE FROM task_history WHERE task_id = \?', \[taskId\]\);\n\s*/g, '');

fs.writeFileSync('backend/src/routes/tasks.js', code);
