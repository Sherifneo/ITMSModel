const fs = require('fs');
let code = fs.readFileSync('frontend/src/pages/Tasks.jsx', 'utf8');

// Replace {taskToDelete && ...} with nothing, in ALL occurrences except the one inside MyTasks
// Actually let's just find exactly where TasksDashboard and ManagerTasks are.

code = code.replace(/function TasksDashboard\(\) \{([\s\S]*?)\{taskToDelete && <DeleteTaskModal[\s\S]*?\}\s*<\/div>\s*\);\s*\}/, 
  "function TasksDashboard() {$1\n      </div>\n    );\n  }"
);

code = code.replace(/function ManagerTasks\(\) \{([\s\S]*?)\{taskToDelete && <DeleteTaskModal[\s\S]*?\}\s*<\/div>\s*\);\s*\}/, 
  "function ManagerTasks() {$1\n      </div>\n    );\n  }"
);

fs.writeFileSync('frontend/src/pages/Tasks.jsx', code);
