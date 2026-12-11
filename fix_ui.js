const fs = require('fs');
let code = fs.readFileSync('frontend/src/pages/Tasks.jsx', 'utf8');

// Remove the rogue delete button
code = code.replace(/<button className="btn sm danger ghost" onClick=\{\(\) => setDeleteConfirm\(true\)\}>Delete Task<\/button>/g, '');

// Add rollback button for in_progress
code = code.replace(/<button className="btn primary" onClick=\{\(\) => setStatus\('review'\)\}>Send to Review<\/button>\n\s*<button className="btn" onClick=\{\(\) => setStatus\('waiting'\)\}>Mark Blocked<\/button>/, 
  "<button className=\"btn primary\" onClick={() => setStatus('review')}>Send to Review</button>\n                    <button className=\"btn\" onClick={() => setStatus('waiting')}>Send to Waiting</button>\n                    <button className=\"btn ghost danger\" onClick={() => setStatus('started')}>Back to To Do</button>");

// Add rollback button for waiting -> to do? No, they asked for "in_progress > back to todo".
// Let's also check the "Return to In Progress" for review
code = code.replace(/<button className="btn" onClick=\{\(\) => setStatus\('in_progress'\)\}>Return to In Progress<\/button>/, 
  "<button className=\"btn danger ghost\" onClick={() => setStatus('in_progress')}>Back to In Progress</button>");

code = code.replace(/<button className="btn danger" onClick=\{\(\) => setStatus\('in_progress'\)\}>Resume In Progress<\/button>/, 
  "<button className=\"btn primary\" onClick={() => setStatus('in_progress')}>Resume In Progress</button>\n                <button className=\"btn ghost danger\" onClick={() => setStatus('started')}>Back to To Do</button>");

fs.writeFileSync('frontend/src/pages/Tasks.jsx', code);
