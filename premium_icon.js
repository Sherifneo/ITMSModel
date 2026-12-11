const fs = require('fs');
let code = fs.readFileSync('frontend/src/pages/Tasks.jsx', 'utf8');

// The current style string is: <img src="/delete.png" alt="Delete" style={{ width: 24, height: 24, objectFit: 'contain', margin: '0 auto', display: 'block' }} />
// We'll replace it with a sleek, premium SVG.
const svgIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', margin: '0 auto' }}>
  <path d="M3 6h18"></path>
  <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path>
  <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path>
  <line x1="10" y1="11" x2="10" y2="17"></line>
  <line x1="14" y1="11" x2="14" y2="17"></line>
</svg>`;

code = code.replace(/<img src="\/delete\.png"[^>]*\/>/g, svgIcon);

fs.writeFileSync('frontend/src/pages/Tasks.jsx', code);
