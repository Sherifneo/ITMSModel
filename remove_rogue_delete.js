const fs = require('fs');
let code = fs.readFileSync('frontend/src/pages/Tasks.jsx', 'utf8');
code = code.replace(/<button className="btn sm danger ghost" onClick=\{\(\) => setDeleteConfirm\(true\)\}>Delete Task<\/button>/g, '');
fs.writeFileSync('frontend/src/pages/Tasks.jsx', code);
