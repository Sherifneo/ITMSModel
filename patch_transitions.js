const fs = require('fs');
let code = fs.readFileSync('backend/src/routes/tasks.js', 'utf8');

const oldMap = `const allowedTransitions = {
      started: ['in_progress'],
      in_progress: ['waiting', 'review'],
      waiting: ['in_progress'],
      review: ['in_progress', 'completed'],
      completed: [],
    };`;

const newMap = `const allowedTransitions = {
      started: ['in_progress'],
      in_progress: ['started', 'waiting', 'review'],
      waiting: ['started', 'in_progress'],
      review: ['in_progress', 'completed'],
      completed: ['in_progress'],
    };`;

code = code.replace(oldMap, newMap);
fs.writeFileSync('backend/src/routes/tasks.js', code);
