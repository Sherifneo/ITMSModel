const fs = require('fs');
let code = fs.readFileSync('frontend/src/pages/Tasks.jsx', 'utf8');

code = code.replace(/<button className="btn" onClick=\{\(\) => setStatus\('waiting'\)\}>Mark Blocked<\/button>/g, 
  "<button className=\"btn\" onClick={() => setStatus('waiting')}>Send to Waiting</button>\n                    <button className=\"btn ghost danger\" onClick={() => setStatus('started')}>Back to To Do</button>");

fs.writeFileSync('frontend/src/pages/Tasks.jsx', code);
