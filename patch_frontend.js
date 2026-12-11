const fs = require('fs');
let code = fs.readFileSync('frontend/src/pages/Tasks.jsx', 'utf8');

// 1. Add Reporting To in NewTaskModal
const ntTarget1 = `const [departmentCode, setDepartmentCode] = useState('');
  const [primaryAssignee, setPrimaryAssignee] = useState(initialAssigneeId || user.id);`;
const ntReplace1 = `const [departmentCode, setDepartmentCode] = useState('');
  const [primaryAssignee, setPrimaryAssignee] = useState(initialAssigneeId || user.id);
  const [reportingToId, setReportingToId] = useState(user.id);`;
code = code.replace(ntTarget1, ntReplace1);

const ntTarget2 = `        project_id: projectId || null, 
        department_code: departmentCode || null,
        primary_assignee_id: primaryAssignee,
        tags`;
const ntReplace2 = `        project_id: projectId || null, 
        department_code: departmentCode || null,
        primary_assignee_id: primaryAssignee,
        reporting_to_id: reportingToId,
        tags`;
code = code.replace(ntTarget2, ntReplace2);

const ntTarget3 = `        <div>
          <label className="fld">Assign To</label>
          <UserPicker value={primaryAssignee} onChange={setPrimaryAssignee} />
        </div>
      </div>

        <div className="grid2b" style={{ marginTop: 0 }}>`;
const ntReplace3 = `        <div>
          <label className="fld">Assign To</label>
          <UserPicker value={primaryAssignee} onChange={setPrimaryAssignee} />
        </div>
      </div>

      <div className="grid2b" style={{ marginTop: 0 }}>
        <div>
          <label className="fld">Reporting To</label>
          <UserPicker value={reportingToId} onChange={setReportingToId} />
        </div>
        <div></div>
      </div>

        <div className="grid2b" style={{ marginTop: 0 }}>`;
code = code.replace(ntTarget3, ntReplace3);

// 2. Add Due Status to Tasks Table 
const helperCode = `import { PieChart, Pie, Cell, ResponsiveContainer, Label } from 'recharts';

function getDueStatus(dueDate, status) {
  if (status === 'completed') return <span className="badge" style={{background:'var(--ink-4)',color:'var(--ink-2)'}}>Completed</span>;
  if (!dueDate) return <span className="badge" style={{background:'var(--surface-soft)',color:'var(--ink-2)'}}>No Due Date</span>;
  
  const now = new Date();
  const due = new Date(dueDate);
  const diffHours = (due - now) / (1000 * 60 * 60);
  
  if (diffHours < 0) return <span className="badge danger">Overdue</span>;
  if (diffHours < 48) return <span className="badge warning">Due Soon</span>;
  return <span className="badge success">On Track</span>;
}
`;
code = code.replace("import { PieChart, Pie, Cell, ResponsiveContainer, Label } from 'recharts';", helperCode);

const thTarget1 = `<th>Priority</th>
                <th>Due Date</th>
                <th>Actions</th>`;
const thReplace1 = `<th>Priority</th>
                <th>Due Date</th>
                <th>Due Status</th>
                <th>Actions</th>`;
code = code.replace(thTarget1, thReplace1);

const tdTarget1 = `<td>{t.due_at ? new Date(t.due_at).toLocaleDateString() : '-'}</td>
                  <td>
                    <Link to={\`/tasks/\${t.id}\`} className="btn ghost sm">Open</Link>
                  </td>`;
const tdReplace1 = `<td>{t.due_at ? new Date(t.due_at).toLocaleDateString() : '-'}</td>
                  <td>{getDueStatus(t.due_at, t.status)}</td>
                  <td>
                    <Link to={\`/tasks/\${t.id}\`} className="btn ghost sm">Open</Link>
                  </td>`;
code = code.replace(tdTarget1, tdReplace1);


// 3. Update confirmWaiting modal
const waitTarget1 = `const [confirmWaiting, setConfirmWaiting] = useState(false);
    const [waitingReason, setWaitingReason] = useState('');`;
const waitReplace1 = `const [confirmWaiting, setConfirmWaiting] = useState(false);
    const [waitingReason, setWaitingReason] = useState('');
    const [waitingOnUserId, setWaitingOnUserId] = useState('');`;
code = code.replace(waitTarget1, waitReplace1);

const waitModalTarget = `{confirmWaiting && (
          <Modal title="Mark Task Blocked/Waiting" onClose={() => setConfirmWaiting(false)}>
            <p>Please provide a reason why this task is blocked or waiting:</p>
            <textarea className="input" style={{ minHeight: 80, marginTop: 12, width: '100%', resize: 'vertical' }} value={waitingReason} onChange={e => setWaitingReason(e.target.value)} placeholder="Reason..."></textarea>
            <div className="modal-actions" style={{ marginTop: 24 }}>
              <button className="btn" onClick={() => setConfirmWaiting(false)}>Cancel</button>
              <button className="btn primary" disabled={!waitingReason.trim()} onClick={async () => {
                setConfirmWaiting(false);
                try {
                  await apiUpdateTaskStatus(id, { new_status: 'waiting', reason: waitingReason, waiting_reason_id: 1, waiting_reason_text: 'Blocked' });`;
const waitModalReplace = `{confirmWaiting && (
          <Modal title="Send to Waiting" onClose={() => setConfirmWaiting(false)}>
            <p style={{marginBottom: 12}}>This status indicates the task is waiting on an external dependency or another user's input, but remains active.</p>
            
            <label className="fld">Waiting for what?</label>
            <textarea className="input" style={{ minHeight: 80, marginTop: 4, width: '100%', resize: 'vertical' }} value={waitingReason} onChange={e => setWaitingReason(e.target.value)} placeholder="E.g. Waiting for vendor reply..."></textarea>
            
            <div style={{marginTop: 16}}>
              <label className="fld">From who? (Optional)</label>
              <UserPicker value={waitingOnUserId} onChange={setWaitingOnUserId} />
            </div>

            <div className="modal-actions" style={{ marginTop: 24 }}>
              <button className="btn" onClick={() => setConfirmWaiting(false)}>Cancel</button>
              <button className="btn primary" disabled={!waitingReason.trim()} onClick={async () => {
                setConfirmWaiting(false);
                try {
                  await apiUpdateTaskStatus(id, { new_status: 'waiting', reason: waitingReason, waiting_reason_id: 1, waiting_reason_text: waitingReason, waiting_on_user_id: waitingOnUserId || null });`;
code = code.replace(waitModalTarget, waitModalReplace);

fs.writeFileSync('frontend/src/pages/Tasks.jsx', code);
console.log('Frontend Tasks.jsx updated successfully');
