const fs = require('fs');

let code = fs.readFileSync('frontend/src/pages/Tasks.jsx', 'utf8');

const regexManagerTasks = /function ManagerTasks\(\) \{[\s\S]*?\}\n\s*\n\s*function EditTaskModal/g;

const replacementManagerTasks = `class ManagerTasksBoundary extends React.Component {
  constructor(props) { super(props); this.state = { hasError: false, error: null }; }
  static getDerivedStateFromError(error) { return { hasError: true, error }; }
  render() { 
    if (this.state.hasError) return <div style={{padding:20}}><h2>Error loading Manager View</h2><pre>{String(this.state.error)}</pre></div>;
    return this.props.children;
  }
}

function ManagerTasksContent() {
  const { user } = useStore();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user || !user.id) return;
    apiGetTasks({ manager_id: user.id })
      .then(res => {
        if (res && Array.isArray(res.tasks)) {
          setTasks(res.tasks);
        } else {
          setTasks([]);
        }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [user?.id]);

  return (
    <div>
      <div className="row section-title" style={{ marginBottom: 16 }}>
        <h2>Team Tasks (Managed by Me)</h2>
      </div>
      <div className="glass panel" style={{ padding: 0, overflowX: 'auto' }}>
        <table className="tbl">
          <thead>
            <tr>
              <th>Task ID</th>
              <th>Title</th>
              <th>Primary Assignee</th>
              <th>Status</th>
              <th>Due Date</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="5" className="empty">Loading...</td></tr>
            ) : tasks.length === 0 ? (
              <tr><td colSpan="5" className="empty">No tasks found.</td></tr>
            ) : (
              tasks.map(t => (
                <tr key={t?.id || Math.random()}>
                  <td>{t?.id ? <Link to={\`/tasks/\${t.id}\`} className="tnum">{t.task_number || 'UNKNOWN'}</Link> : 'UNKNOWN'}</td>
                  <td className="ttitle">{t?.title || 'Untitled'}</td>
                  <td>{t?.primary_assignee || 'Unassigned'}</td>
                  <td><span className={\`badge st_\${t?.status || 'started'}\`}>{String(t?.status || 'started').replace('_', ' ').toUpperCase()}</span></td>
                  <td>{t?.due_at ? new Date(t.due_at).toLocaleDateString() : '-'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ManagerTasks() {
  return <ManagerTasksBoundary><ManagerTasksContent /></ManagerTasksBoundary>;
}

function EditTaskModal`;

code = code.replace(regexManagerTasks, replacementManagerTasks);

fs.writeFileSync('frontend/src/pages/Tasks.jsx', code);
