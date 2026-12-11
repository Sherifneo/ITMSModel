const fs = require('fs');

const originalContent = fs.readFileSync('tmp_Tasks.jsx', 'utf8');
const lines = originalContent.split('\n');

let start = -1;
let end = -1;
for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes('function TaskDetail() {')) start = i;
  if (lines[i].includes('export default function Tasks() {')) end = i;
}

if (start === -1 || end === -1) {
  console.error("Could not find boundaries");
  process.exit(1);
}

const before = lines.slice(0, start - 1).join('\n'); // Keep up to the comment // --- Task Detail ---
const after = lines.slice(end - 1).join('\n');       // Keep the // --- Layout --- and Tasks component

const newComponent = fs.readFileSync('tmp_TaskDetail.jsx', 'utf8');

const finalContent = before + '\n' + newComponent + '\n' + after;

fs.writeFileSync('frontend/src/pages/Tasks.jsx', finalContent, 'utf8');
console.log('Tasks.jsx updated successfully.');
