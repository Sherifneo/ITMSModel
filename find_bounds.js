const fs = require('fs');
const content = fs.readFileSync('tmp_Tasks.jsx', 'utf8');
const lines = content.split('\n');

let start = -1;
let end = -1;

for (let i = 0; i < lines.length; i++) {
  if (lines[i].includes('function TaskDetail() {')) start = i;
  if (lines[i].includes('export default function Tasks() {')) end = i;
}
console.log('Start:', start, 'End:', end);
