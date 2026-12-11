const fs = require('fs');
let code = fs.readFileSync('frontend/src/pages/Tasks.jsx', 'utf8');

// The current style string is: style={{ width: 16, height: 16, objectFit: 'contain' }}
code = code.replace(/style=\{\{ width: 16, height: 16, objectFit: 'contain' \}\}/g, 
  "style={{ width: 24, height: 24, objectFit: 'contain', margin: '0 auto', display: 'block' }}");

fs.writeFileSync('frontend/src/pages/Tasks.jsx', code);
