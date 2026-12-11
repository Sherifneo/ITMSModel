const fs = require('fs');

let content = fs.readFileSync('backend/src/routes/tasks.js', 'utf8');

const anchor1 = '    `, [taskId, user_id, assignment_role, req.user.id, assignment_role]);';
const idx1 = content.indexOf(anchor1);

const anchor2 = '    res.json({ attachments });';
const idx2 = content.indexOf(anchor2, idx1);

if (idx1 !== -1 && idx2 !== -1) {
  const replacement = `    \`, [taskId, user_id, assignment_role, req.user.id, assignment_role]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});`;

  content = content.substring(0, idx1) + replacement + content.substring(idx2 + anchor2.length);
  fs.writeFileSync('backend/src/routes/tasks.js', content);
  console.log('Applied fix!');
}

let braces = 0;
let parens = 0;
let backticks = (content.match(/`/g) || []).length;

for (let i = 0; i < content.length; i++) {
  if (content[i] === '{') braces++;
  if (content[i] === '}') braces--;
  if (content[i] === '(') parens++;
  if (content[i] === ')') parens--;
}

console.log('Braces balance:', braces);
console.log('Parens balance:', parens);
console.log('Backticks total:', backticks);
