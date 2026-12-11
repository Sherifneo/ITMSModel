const fs = require('fs');
const content = fs.readFileSync('backend/src/routes/tasks.js', 'utf8');

const target = `    \`, [taskId, user_id, assignment_role, req.user.id, assignment_role]);
    const [attachments] = await pool.query(
      'SELECT id, file_name, mime_type, file_size, uploader_id, created_at FROM tms_task_attachments WHERE task_id = ?',
      [req.params.id]
    );
    res.json({ attachments });`;

const replacement = `    \`, [taskId, user_id, assignment_role, req.user.id, assignment_role]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});`;

const newContent = content.replace(target, replacement);
fs.writeFileSync('backend/src/routes/tasks.js', newContent);
console.log('Fixed');
