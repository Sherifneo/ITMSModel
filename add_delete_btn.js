const fs = require('fs');
const content = fs.readFileSync('frontend/src/pages/Tasks.jsx', 'utf8');

let updated = content.replace(
  'apiDownloadTaskAttachment } from',
  'apiDownloadTaskAttachment, apiDeleteTask } from'
);

updated = updated.replace(
  'const [confirmComplete, setConfirmComplete] = useState(false);',
  `const [confirmComplete, setConfirmComplete] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [deleteInput, setDeleteInput] = useState('');
  const [deleting, setDeleting] = useState(false);`
);

const deleteLogic = `
  const handleDeleteTask = async () => {
    setDeleting(true);
    try {
      await apiDeleteTask(id);
      navigate('/tasks');
    } catch(e) {
      alert(e.message);
      setDeleting(false);
      setDeleteConfirm(false);
    }
  };
`;

updated = updated.replace(
  'const confirmAndComplete = async () => {',
  deleteLogic + '\n  const confirmAndComplete = async () => {'
);

updated = updated.replace(
  '<button className="btn sm" onClick={() => setIsEditing(true)}>Edit Task</button>',
  '<button className="btn sm danger ghost" onClick={() => setDeleteConfirm(true)}>Delete Task</button>\n          <button className="btn sm" onClick={() => setIsEditing(true)}>Edit Task</button>'
);

const modalCode = `
      {deleteConfirm && (
        <Modal title="Delete Task" onClose={() => setDeleteConfirm(false)}>
          <div style={{ marginBottom: 16 }}>
            <p style={{ fontWeight: 600, color: 'var(--danger)' }}>WARNING: This action cannot be undone.</p>
            <div style={{ background: 'var(--surface-soft)', padding: 12, borderRadius: 8, marginTop: 12 }}>
              <div style={{ fontWeight: 700, marginBottom: 4 }}>{task.task_number}: {task.title}</div>
              <div style={{ fontSize: 13, color: 'var(--ink-2)' }}>{task.description || 'No description'}</div>
            </div>
            <p style={{ marginTop: 16 }}>Please type <strong>{task.task_number}</strong> to confirm deletion.</p>
            <input className="input" value={deleteInput} onChange={e => setDeleteInput(e.target.value)} placeholder={task.task_number} />
          </div>
          <div className="modal-actions" style={{ marginTop: 24 }}>
            <button className="btn" onClick={() => setDeleteConfirm(false)}>Cancel</button>
            <button className="btn danger" disabled={deleteInput !== task.task_number || deleting} onClick={handleDeleteTask}>{deleting ? 'Deleting...' : 'Confirm Delete'}</button>
          </div>
        </Modal>
      )}
`;

updated = updated.replace(
  '{confirmComplete && (',
  modalCode + '\n      {confirmComplete && ('
);

fs.writeFileSync('frontend/src/pages/Tasks.jsx', updated, 'utf8');
