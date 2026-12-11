const fs = require('fs');
let code = fs.readFileSync('frontend/src/pages/Tasks.jsx', 'utf8');

code = code.replace(/🗑️/g, "<img src=\"/delete.png\" alt=\"Delete\" style={{ width: 16, height: 16, objectFit: 'contain' }} />");

fs.writeFileSync('frontend/src/pages/Tasks.jsx', code);
