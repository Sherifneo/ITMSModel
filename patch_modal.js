const fs = require('fs');
let code = fs.readFileSync('frontend/src/pages/Tasks.jsx', 'utf8');

code = code.replace(/<\/table>\s*<\/div>\s*<\/div>/g, 
  "</table>\n        </div>\n        {taskToDelete && <DeleteTaskModal task={taskToDelete} onClose={() => setTaskToDelete(null)} onSuccess={() => { setTaskToDelete(null); window.location.reload(); }} />}\n      </div>");

fs.writeFileSync('frontend/src/pages/Tasks.jsx', code);
