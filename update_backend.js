const fs = require('fs');
let code = fs.readFileSync('backend/src/routes/tasks.js', 'utf8');

const postRouteTarget = `  const {
    title, description, project_id, kanban_task_id, parent_task_id,
    workstream_id, task_type_id, priority, department_code,
    estimated_minutes, start_at, due_at, all_day, tags, primary_assignee_id
  } = req.body;`;

const postRouteReplace = `  const {
    title, description, project_id, kanban_task_id, parent_task_id,
    workstream_id, task_type_id, priority, department_code,
    estimated_minutes, start_at, due_at, all_day, tags, primary_assignee_id,
    reporting_to_id
  } = req.body;`;
code = code.replace(postRouteTarget, postRouteReplace);

const postManagerTarget = `    let finalAssignee = primary_assignee_id;
    let managerId = req.user.id;
    
    if (project_id) {
      const [projRows] = await conn.query('SELECT owner_id FROM projects WHERE id = ?', [project_id]);
      if (projRows.length > 0) {
        managerId = projRows[0].owner_id;
        if (!finalAssignee) finalAssignee = projRows[0].owner_id;
      }
    }`;

const postManagerReplace = `    let finalAssignee = primary_assignee_id;
    let managerId = reporting_to_id || req.user.id;
    
    if (project_id && !reporting_to_id) {
      const [projRows] = await conn.query('SELECT owner_id FROM projects WHERE id = ?', [project_id]);
      if (projRows.length > 0) {
        managerId = projRows[0].owner_id;
        if (!finalAssignee) finalAssignee = projRows[0].owner_id;
      }
    }`;
code = code.replace(postManagerTarget, postManagerReplace);

const putStatusTarget = `tmsTasksRouter.put('/:id/status', async (req, res, next) => {
  const taskId = req.params.id;
  const { new_status, reason, waiting_reason_id, waiting_reason_text, expected_resume_date } = req.body;`;

const putStatusReplace = `tmsTasksRouter.put('/:id/status', async (req, res, next) => {
  const taskId = req.params.id;
  const { new_status, reason, waiting_reason_id, waiting_reason_text, expected_resume_date, waiting_on_user_id } = req.body;`;
code = code.replace(putStatusTarget, putStatusReplace);

const putUpdateTarget = `    if (new_status === 'waiting') {
      if (!waiting_reason_id && !waiting_reason_text) throw new Error('Waiting reason is required');
      updateSql += ', waiting_reason_id = ?, waiting_reason_text = ?, waiting_since = NOW(), expected_resume_date = ?';
      params.push(waiting_reason_id || null, waiting_reason_text || null, expected_resume_date || null);
    } else if (new_status === 'completed') {`;

const putUpdateReplace = `    if (new_status === 'waiting') {
      if (!waiting_reason_id && !waiting_reason_text) throw new Error('Waiting reason is required');
      updateSql += ', waiting_reason_id = ?, waiting_reason_text = ?, waiting_on_user_id = ?, waiting_since = NOW(), expected_resume_date = ?';
      params.push(waiting_reason_id || null, waiting_reason_text || null, waiting_on_user_id || null, expected_resume_date || null);
    } else if (new_status === 'completed') {`;
code = code.replace(putUpdateTarget, putUpdateReplace);

fs.writeFileSync('backend/src/routes/tasks.js', code);
console.log('Backend tasks updated successfully');
