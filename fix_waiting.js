const fs = require('fs');
let code = fs.readFileSync('frontend/src/pages/Tasks.jsx', 'utf8');

// Add states
code = code.replace(/const \[confirmComplete, setConfirmComplete\] = useState\(false\);/, 
  "const [confirmComplete, setConfirmComplete] = useState(false);\n    const [confirmWaiting, setConfirmWaiting] = useState(false);\n    const [waitingReason, setWaitingReason] = useState('');");

// Update setStatus
code = code.replace(/if \(st === 'completed'\) \{[\s\S]*?return;\n\s*\}/, 
  `if (st === 'completed') {
          setConfirmComplete(true);
          setTask({ ...task, status: previousStatus });
          return;
        }
        if (st === 'waiting') {
          setConfirmWaiting(true);
          setTask({ ...task, status: previousStatus });
          return;
        }`);

// Add Modal
const waitingModal = `
        {confirmWaiting && (
          <Modal title="Mark Task Blocked/Waiting" onClose={() => setConfirmWaiting(false)}>
            <p>Please provide a reason why this task is blocked or waiting:</p>
            <textarea className="input" style={{ minHeight: 80, marginTop: 12, width: '100%', resize: 'vertical' }} value={waitingReason} onChange={e => setWaitingReason(e.target.value)} placeholder="Reason..."></textarea>
            <div className="modal-actions" style={{ marginTop: 24 }}>
              <button className="btn" onClick={() => setConfirmWaiting(false)}>Cancel</button>
              <button className="btn primary" disabled={!waitingReason.trim()} onClick={async () => {
                setConfirmWaiting(false);
                try {
                  await apiUpdateTaskStatus(id, { new_status: 'waiting', reason: waitingReason, waiting_reason_id: 1, waiting_reason_text: 'Blocked' });
                  // Add an explicit comment so it shows up in the timeline tab
                  await fetch(\`/api/tasks/\${id}/action\`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + localStorage.getItem('token') },
                    body: JSON.stringify({ action: 'comment', comment: \`Marked as Waiting/Blocked: \${waitingReason}\` })
                  });
                  loadData();
                  setWaitingReason('');
                } catch (e) {
                  alert(e.message);
                }
              }}>Submit</button>
            </div>
          </Modal>
        )}
`;
code = code.replace(/\{confirmComplete && \(/, waitingModal + "\n        {confirmComplete && (");

// Add Waiting to wfColumns
code = code.replace(/\{ id: 'in_progress', label: 'In Progress' \},/, 
  "{ id: 'in_progress', label: 'In Progress' },\n      { id: 'waiting', label: 'Waiting' },");

fs.writeFileSync('frontend/src/pages/Tasks.jsx', code);
