const fs = require('fs');
let code = fs.readFileSync('frontend/src/pages/Tasks.jsx', 'utf8');

// 1. Remove delete logic from TaskDetail
code = code.replace(/const \[deleteConfirm, setDeleteConfirm\] = useState\(false\);\n\s*const \[deleteInput, setDeleteInput\] = useState\(''\);\n\s*const \[deleting, setDeleting\] = useState\(false\);/, '');

code = code.replace(/const handleDeleteTask = async \(\) => \{[\s\S]*?catch\(e\) \{[\s\S]*?setDeleting\(false\);\n\s*setDeleteConfirm\(false\);\n\s*\}\n\s*\};\n/, '');

code = code.replace(/<button className="btn sm danger ghost" onClick=\{\(\) => setDeleteConfirm\(true\)\}>Delete Task<\/button>\n\s*/, '');

code = code.replace(/\{deleteConfirm && \([\s\S]*?<\/Modal>\n\s*\)\}\n/, '');

// 2. Add DeleteTaskModal component
const modalCode = `
function DeleteTaskModal({ task, onClose, onSuccess }) {
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  
  const handleDelete = async () => {
    setBusy(true);
    try {
      await apiDeleteTask(task.id);
      onSuccess();
    } catch(e) {
      alert(e.message);
      setBusy(false);
    }
  };

  return (
    <Modal title="Delete Task" onClose={onClose}>
      <div style={{ marginBottom: 16 }}>
        <p style={{ fontWeight: 600, color: 'var(--danger)' }}>WARNING: This action cannot be undone.</p>
        <div style={{ background: 'var(--surface-soft)', padding: 12, borderRadius: 8, marginTop: 12 }}>
          <div style={{ fontWeight: 700, marginBottom: 4 }}>{task.task_number}: {task.title}</div>
          <div style={{ fontSize: 13, color: 'var(--ink-2)' }}>{task.description || 'No description'}</div>
        </div>
        <p style={{ marginTop: 16 }}>Please type <strong>{task.task_number}</strong> to confirm deletion.</p>
        <input className="input" value={input} onChange={e => setInput(e.target.value)} placeholder={task.task_number} />
      </div>
      <div className="modal-actions" style={{ marginTop: 24 }}>
        <button className="btn" onClick={onClose}>Cancel</button>
        <button className="btn danger" disabled={input !== task.task_number || busy} onClick={handleDelete}>{busy ? 'Deleting...' : 'Confirm Delete'}</button>
      </div>
    </Modal>
  );
}
`;

code = code.replace(/function TaskDetail\(\) \{/, modalCode + '\nfunction TaskDetail() {');

// 3. Inject delete state into MyTasks and TasksDashboard
code = code.replace(/const \[loading, setLoading\] = useState\(true\);/g, 
  "const [loading, setLoading] = useState(true);\n    const [taskToDelete, setTaskToDelete] = useState(null);");

code = code.replace(/<td><Link to=\{\`\/tasks\/\$\{t\.id\}\`} className="btn sm ghost">View<\/Link><\/td>/g, 
  `<td>
                    <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                      <Link to={\`/tasks/\${t.id}\`} className="btn sm ghost">View</Link>
                      <button className="btn sm danger ghost" style={{ padding: '0 6px', color: 'var(--danger)', fontSize: 16 }} onClick={() => setTaskToDelete(t)} title="Delete Task">🗑️</button>
                    </div>
                  </td>`);

code = code.replace(/<\/table>\n\s*<\/div>/g, 
  `</table>\n        </div>\n        {taskToDelete && <DeleteTaskModal task={taskToDelete} onClose={() => setTaskToDelete(null)} onSuccess={() => { setTaskToDelete(null); window.location.reload(); }} />}`);

fs.writeFileSync('frontend/src/pages/Tasks.jsx', code);
