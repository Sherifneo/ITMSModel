import React, { useState, useEffect } from 'react';
import { Routes, Route, NavLink, useNavigate, useLocation, useParams, Link } from 'react-router-dom';
import { useStore } from '../store.jsx';
import { Modal, Avatar, UserPicker } from '../ui.jsx';
import { timeAgo } from '../i18n.js';
import { apiGetTasks, apiGetTaskDetail, apiCreateTask, apiUpdateTaskStatus, apiGetTasksMasterData, apiGetTaskTimeline, apiAddTaskComment, apiAddTaskAssignment, apiUpdateTaskDetails, apiUploadTaskAttachment, apiGetTaskAttachments, apiDownloadTaskAttachment, apiDeleteTask } from '../api.js';
import { PieChart, Pie, Cell, ResponsiveContainer, Label } from 'recharts';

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


function NewTaskModal({ onClose, onCreated, initialAssigneeId, initialStartDate, initialStartTime, initialEndTime }) {
  const { lang, user, projects, deptsRaw } = useStore();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState('Medium');
  
  const todayStr = new Date().toISOString().split('T')[0];
  const [startDate, setStartDate] = useState(initialStartDate || todayStr);
  const [startTime, setStartTime] = useState(initialStartTime || '');
  const [dueDate, setDueDate] = useState(initialStartDate || todayStr);
  const [endTime, setEndTime] = useState(initialEndTime || '');
  const [allDay, setAllDay] = useState(!initialStartTime);
  
  const [projectId, setProjectId] = useState('');
  const [departmentCode, setDepartmentCode] = useState('');
  const [primaryAssignee, setPrimaryAssignee] = useState(initialAssigneeId || user.id);
  const [tagsStr, setTagsStr] = useState('');
  
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async () => {
    setBusy(true); setErr('');
    try {
      const tags = tagsStr.split(',').map(s => s.trim()).filter(Boolean);
      let finalStart = startDate || null;
      if (finalStart && startTime && !allDay) finalStart += ' ' + startTime + ':00';
      let finalDue = dueDate || null;
      if (finalDue && endTime && !allDay) finalDue += ' ' + endTime + ':00';
      
      await apiCreateTask({
        title, 
        description, 
        priority, 
        start_at: finalStart,
        due_at: finalDue,
        all_day: allDay,
        project_id: projectId || null, 
        department_code: departmentCode || null,
        primary_assignee_id: primaryAssignee,
        tags
      });
      onCreated();
      onClose();
    } catch (e) {
      setErr(e.message);
      setBusy(false);
    }
  };

  return (
    <Modal title="Create Task" onClose={onClose}>
      <label className="fld">Task Title *</label>
      <input className="input" autoFocus value={title} onChange={(e) => setTitle(e.target.value)} />
      
      <label className="fld">Description</label>
      <textarea className="input" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
      
      <div className="grid2b" style={{ marginTop: 0 }}>
        <div>
          <label className="fld">Priority</label>
          <select className="select" value={priority} onChange={(e) => setPriority(e.target.value)}>
            <option value="Low">Low</option>
            <option value="Medium">Medium</option>
            <option value="High">High</option>
            <option value="Critical">Critical</option>
          </select>
        </div>
        <div>
          <label className="fld">Department</label>
          <select className="select" value={departmentCode} onChange={(e) => setDepartmentCode(e.target.value)}>
            <option value="">(None)</option>
            {(deptsRaw||[]).filter(d => d.active).map(d => <option key={d.code} value={d.code}>{d.name_en}</option>)}
          </select>
        </div>
      </div>
      
      <div className="grid2b" style={{ marginTop: 0 }}>
        <div>
          <label className="fld">Project (Optional)</label>
          <select className="select" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
            <option value="">(Standalone Task)</option>
            {projects.map(p => <option key={p.id} value={p.id}>{p.name[lang]}</option>)}
          </select>
        </div>
        <div>
          <label className="fld">Assign To</label>
          <UserPicker value={primaryAssignee} onChange={setPrimaryAssignee} />
        </div>
      </div>

        <div className="grid2b" style={{ marginTop: 0 }}>
          <div>
            <label className="fld">Start Date</label>
            <div style={{ display: 'flex', gap: 4 }}>
              <input className="input" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              {!allDay && <input className="input" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} style={{ width: 100 }} />}
            </div>
          </div>
          <div>
            <label className="fld">Due Date</label>
            <div style={{ display: 'flex', gap: 4 }}>
              <input className="input" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
              {!allDay && <input className="input" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} style={{ width: 100 }} />}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
          <input type="checkbox" id="allday" checked={allDay} onChange={e => setAllDay(e.target.checked)} />
          <label htmlFor="allday" className="fld" style={{ margin: 0 }}>All Day Task</label>
        </div>

      <label className="fld">Tags (comma separated)</label>
      <input className="input" value={tagsStr} onChange={(e) => setTagsStr(e.target.value)} placeholder="e.g. design, urgent" />

      {err && <div className="hint" style={{ color: 'var(--danger)', marginTop: 10 }}>{err}</div>}
      <div className="modal-actions">
        <button className="btn" onClick={onClose} disabled={busy}>Cancel</button>
        <button className="btn primary" disabled={busy || !title.trim()} onClick={submit}>
          {busy ? '…' : 'Create Task'}
        </button>
      </div>
    </Modal>
  );
}

// TaskCalendar has been moved to its own route

function GaugeChart({ percentage, title }) {
  const data = [
    { name: 'Done', value: percentage },
    { name: 'Remaining', value: Math.max(0, 100 - percentage) }
  ];
  return (
    <div style={{ textAlign: 'center', width: '100%', marginBottom: 16 }}>
      {title && <h4 style={{ margin: '0 0 10px 0', color: 'var(--ink-2)' }}>{title}</h4>}
      <ResponsiveContainer width="100%" height={120}>
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="100%"
            startAngle={180}
            endAngle={0}
            innerRadius={60}
            outerRadius={80}
            dataKey="value"
            stroke="none"
          >
            <Cell fill="var(--primary)" />
            <Cell fill="var(--glass-bg)" stroke="var(--hairline)" />
            <Label 
              value={`${Math.round(percentage)}%`} 
              position="centerBottom" 
              dy={-10} 
              style={{ fontSize: '24px', fontWeight: 'bold', fill: 'var(--ink-1)' }} 
            />
          </Pie>
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

// --- Dashboard ---
function TasksDashboard() {
  const { tr, lang, deptsRaw, user } = useStore();
  const [stats, setStats] = useState({ total: 0, started: 0, inProgress: 0, waiting: 0, completed: 0, overdue: 0 });
  const [tasks, setTasks] = useState([]);
  
  // Advanced filters - default to current week
  const now = new Date();
  const startOfWeek = new Date(now);
  startOfWeek.setDate(now.getDate() - now.getDay());
  const endOfWeek = new Date(now);
  endOfWeek.setDate(now.getDate() + (6 - now.getDay()));
  
  const [filterDept, setFilterDept] = useState('');
  const [filterFrom, setFilterFrom] = useState(startOfWeek.toISOString().split('T')[0]);
  const [filterTo, setFilterTo] = useState(endOfWeek.toISOString().split('T')[0]);

  const fetchTasks = () => {
    const params = {};
    if (filterDept) params.department_code = filterDept;
    if (filterFrom) params.date_from = filterFrom;
    if (filterTo) params.date_to = filterTo;
    
    apiGetTasks(params).then(res => {
      if (res.tasks) {
        setTasks(res.tasks);
        setStats({
          total: res.tasks.length,
          started: res.tasks.filter(t => t.status === 'started').length,
          inProgress: res.tasks.filter(t => t.status === 'in_progress').length,
          waiting: res.tasks.filter(t => t.status === 'waiting').length,
          completed: res.tasks.filter(t => t.status === 'completed').length,
          overdue: res.tasks.filter(t => t.due_at && new Date(t.due_at) < new Date() && t.status !== 'completed').length,
        });
      }
    }).catch(console.error);
  };

  useEffect(() => {
    fetchTasks();
  }, [filterDept, filterFrom, filterTo]);

  return (
    <div>
      <div className="row section-title">
        <h2 style={{ flex: 1 }}>Tasks Dashboard</h2>
        <button className="btn primary sm" onClick={() => window.dispatchEvent(new Event('open-new-task'))}>Create Task</button>
      </div>

      <div className="glass panel" style={{ marginBottom: 16 }}>
        <div className="row" style={{ gap: 16 }}>
          <div style={{ flex: 1 }}>
            <label className="fld">Department</label>
            <select className="select" value={filterDept} onChange={e => setFilterDept(e.target.value)}>
              <option value="">All Departments</option>
              {(deptsRaw || []).filter(d => d.active).map(d => <option key={d.code} value={d.code}>{d.name_en}</option>)}
            </select>
          </div>
          <div style={{ flex: 1 }}>
            <label className="fld">Period From</label>
            <input className="input" type="date" value={filterFrom} onChange={e => setFilterFrom(e.target.value)} />
          </div>
          <div style={{ flex: 1 }}>
            <label className="fld">Period To</label>
            <input className="input" type="date" value={filterTo} onChange={e => setFilterTo(e.target.value)} />
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="glass panel">
            <GaugeChart 
              title="Overall Progress" 
              percentage={stats.total > 0 ? (stats.completed / stats.total) * 100 : 0} 
            />
          </div>
          
          <div className="cards" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div className="glass kpi">
              <div className="kpi-k">Total</div>
              <div className="kpi-v">{stats.total}</div>
            </div>
            <div className="glass kpi">
              <div className="kpi-k">To-Do</div>
              <div className="kpi-v">{stats.started}</div>
            </div>
            <div className="glass kpi">
              <div className="kpi-k">In Progress</div>
              <div className="kpi-v">{stats.inProgress}</div>
            </div>
            <div className="glass kpi">
              <div className="kpi-k">Blocked</div>
              <div className="kpi-v">{stats.waiting}</div>
            </div>
            <div className="glass kpi accent-ok">
              <div className="kpi-k">Completed</div>
              <div className="kpi-v">{stats.completed}</div>
            </div>
            <div className="glass kpi accent-danger">
              <div className="kpi-k">Overdue</div>
              <div className="kpi-v">{stats.overdue}</div>
            </div>
          </div>
        </div>
    </div>
  );
}

// --- My Tasks ---
function MyTasks() {
  const { user, lang } = useStore();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
    const [taskToDelete, setTaskToDelete] = useState(null);

  useEffect(() => {
    apiGetTasks({ assigned_user: user.id }).then(res => {
      setTasks(res.tasks || []);
      setLoading(false);
    }).catch(e => { console.error(e); setLoading(false); });
  }, [user.id]);

  return (
    <div>
      <div className="row section-title" style={{ marginBottom: 16 }}>
        <h2>My Tasks</h2>
        <span style={{ flex: 1 }} />
        <button className="btn primary sm" onClick={() => window.dispatchEvent(new Event('open-new-task'))}>Create Task</button>
      </div>
      <div className="glass panel" style={{ padding: 0, overflowX: 'auto' }}>
        <table className="tbl">
          <thead>
            <tr>
              <th>Task ID</th>
              <th>Title</th>
              <th>Project</th>
              <th>Status</th>
              <th>Priority</th>
              <th>Due Date</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? <tr><td colSpan="7" style={{ textAlign: 'center', padding: 20 }}>Loading...</td></tr> : tasks.map(t => (
              <tr key={t.id}>
                <td><Link to={`/tasks/${t.id}`} className="tnum">{t.task_number}</Link></td>
                <td className="ttitle">{t.title}</td>
                <td>{t.project_name}</td>
                <td><span className={`badge st_${t.status}`}>{(t.status || 'started').replace('_', ' ').toUpperCase()}</span></td>
                <td><span className={`badge p${t.priority === 'Critical' ? '1' : t.priority === 'High' ? '2' : t.priority === 'Medium' ? '3' : '4'}`}>{t.priority}</span></td>
                <td>{t.due_at ? new Date(t.due_at).toLocaleDateString() : '-'}</td>
                <td>
                    <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                      <Link to={`/tasks/${t.id}`} className="btn sm ghost">View</Link>
                      <button className="btn sm danger ghost" style={{ padding: '0 6px', color: 'var(--danger)', fontSize: 16 }} onClick={() => setTaskToDelete(t)} title="Delete Task"><svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', margin: '0 auto' }}>
  <path d="M3 6h18"></path>
  <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path>
  <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path>
  <line x1="10" y1="11" x2="10" y2="17"></line>
  <line x1="14" y1="11" x2="14" y2="17"></line>
</svg></button>
                    </div>
                  </td>
              </tr>
            ))}
            {!loading && tasks.length === 0 && <tr><td colSpan="7" className="empty">No tasks found.</td></tr>}
          </tbody>
        </table>
        </div>
        {taskToDelete && <DeleteTaskModal task={taskToDelete} onClose={() => setTaskToDelete(null)} onSuccess={() => { setTaskToDelete(null); window.location.reload(); }} />}
      </div>
    );
  }

// --- Manager Tasks ---
class ManagerTasksBoundary extends React.Component {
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
              tasks.map(t => {
                try {
                  return (
                    <tr key={t?.id || Math.random()}>
                      <td>{t?.id ? <Link to={`/tasks/${t.id}`} className="tnum">{t.task_number || 'UNKNOWN'}</Link> : 'UNKNOWN'}</td>
                      <td className="ttitle">{t?.title || 'Untitled'}</td>
                      <td>{t?.primary_assignee || 'Unassigned'}</td>
                      <td><span className={`badge st_${t?.status || 'started'}`}>{String(t?.status || 'started').replace('_', ' ').toUpperCase()}</span></td>
                      <td>{t?.due_at ? new Date(t.due_at).toLocaleDateString() : '-'}</td>
                    </tr>
                  );
                } catch (e) { return null; }
              })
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


function EditTaskModal({ task, onClose, onUpdated }) {
  const [title, setTitle] = useState(task.title || '');
  const [desc, setDesc] = useState(task.description || '');
  const [startAt, setStartAt] = useState(task.start_at ? task.start_at.substring(0, 16) : '');
  const [dueAt, setDueAt] = useState(task.due_at ? task.due_at.substring(0, 16) : '');
  const [priority, setPriority] = useState(task.priority || 'medium');
  const [assigneeId, setAssigneeId] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {
        title, description: desc,
        start_at: startAt || null,
        due_at: dueAt || null,
        priority
      };
      if (assigneeId) payload.primary_assignee_id = parseInt(assigneeId, 10);
      await apiUpdateTaskDetails(task.id, payload);
      onUpdated();
    } catch(e) {
      alert(e.message || 'Error updating task');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title="Edit Task" onClose={onClose}>
      <label className="fld">Title</label>
      <input className="input" value={title} onChange={e => setTitle(e.target.value)} />
      
      <label className="fld" style={{ marginTop: 12 }}>Description</label>
      <textarea className="input" rows="3" value={desc} onChange={e => setDesc(e.target.value)} />
      
      <div className="grid2" style={{ marginTop: 12 }}>
        <div>
          <label className="fld">Start Date/Time</label>
          <input className="input" type="datetime-local" value={startAt} onChange={e => setStartAt(e.target.value)} />
        </div>
        <div>
          <label className="fld">Due Date/Time</label>
          <input className="input" type="datetime-local" value={dueAt} onChange={e => setDueAt(e.target.value)} />
        </div>
      </div>
      
      <div className="grid2" style={{ marginTop: 12 }}>
        <div>
          <label className="fld">Priority</label>
          <select className="select" value={priority} onChange={e => setPriority(e.target.value)}>
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="critical">Critical</option>
          </select>
        </div>
        <div>
          <label className="fld">Assignee (Optional change)</label>
          <UserPicker value={assigneeId} onChange={setAssigneeId} />
        </div>
      </div>
      
      <div className="modal-actions" style={{ marginTop: 24 }}>
        <button className="btn" onClick={onClose} disabled={saving}>Cancel</button>
        <button className="btn primary" onClick={handleSave} disabled={saving || !title.trim()}>Save Changes</button>
      </div>
    </Modal>
  );
}


// --- Task Detail ---
// --- Task Detail ---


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

function TaskDetail() {
  const { id } = useParams();
  const [task, setTask] = useState(null);
  const [deps, setDeps] = useState([]);
  const [subs, setSubs] = useState([]);
  const [assigns, setAssigns] = useState([]);
  const [tags, setTags] = useState([]);
  const [timeline, setTimeline] = useState([]);
  const [attachments, setAttachments] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [commenting, setCommenting] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [inviteUser, setInviteUser] = useState('');
  const [inviteRole, setInviteRole] = useState('watcher');
  const [confirmComplete, setConfirmComplete] = useState(false);
    const [confirmWaiting, setConfirmWaiting] = useState(false);
    const [waitingReason, setWaitingReason] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [deleteInput, setDeleteInput] = useState('');
  const [deleting, setDeleting] = useState(false);
  
  const [isEditing, setIsEditing] = useState(false);
  const [uploading, setUploading] = useState(false);
  
  const navigate = useNavigate();

  const loadData = () => {
    apiGetTaskDetail(id).then(res => {
      setTask(res.task);
      setDeps(res.dependencies || []);
      setSubs(res.subtasks || []);
      setAssigns(res.assignments || []);
      setTags(res.tags || []);
    }).catch(console.error);

    apiGetTaskTimeline(id).then(res => {
      setTimeline(res.timeline || []);
    }).catch(console.error);
    
    apiGetTaskAttachments(id).then(res => {
      setAttachments(res.attachments || []);
    }).catch(console.error);
  };

  useEffect(() => {
    loadData();
  }, [id]);

  const postComment = async () => {
    if (!commentText.trim()) return;
    setCommenting(true);
    try {
      await apiAddTaskComment(id, commentText);
      setCommentText('');
      loadData();
    } catch(e) {
      console.error(e);
    }
    setCommenting(false);
  };

  const setStatus = async (st) => {
    const previousStatus = task.status;
    // Optimistic UI update
    setTask({ ...task, status: st });
    try {
      if (st === 'completed') {
        setConfirmComplete(true);
        // We revert the optimistic update until they confirm
        setTask({ ...task, status: previousStatus });
        return;
      }
      await apiUpdateTaskStatus(id, { new_status: st, reason: 'Status updated from UI', waiting_reason_id: 1, waiting_reason_text: 'Pending' });
      loadData();
    } catch(e) { 
      console.error(e); 
      alert(e.message);
      // Rollback on failure
      setTask({ ...task, status: previousStatus });
    }
  };

  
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

  const confirmAndComplete = async () => {
    const previousStatus = task.status;
    setTask({ ...task, status: 'completed' });
    try {
      await apiUpdateTaskStatus(id, { new_status: 'completed', reason: 'Confirmed complete via UI' });
      setConfirmComplete(false);
      loadData();
    } catch (e) {
      alert(e.message);
      setConfirmComplete(false);
      setTask({ ...task, status: previousStatus });
    }
  };

  const submitInvite = async () => {
    if (!inviteUser) return;
    try {
      await apiAddTaskAssignment(id, inviteUser, inviteRole);
      setInviting(false);
      setInviteUser('');
      loadData();
    } catch (e) {
      alert(e.message);
    }
  };
  
  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    try {
      await apiUploadTaskAttachment(id, file);
      loadData();
    } catch(err) {
      alert(err.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const downloadFile = (attId) => {
    apiDownloadTaskAttachment(id, attId).then(blob => {
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = '';
      document.body.appendChild(a);
      a.click();
      a.remove();
    }).catch(e => alert(e.message || 'Download failed'));
  };

  if (!task) return <div className="empty">Loading Task {id}...</div>;
  
  const wfColumns = [
    { id: 'started', label: 'To Do' },
    { id: 'in_progress', label: 'In Progress' },
      { id: 'waiting', label: 'Waiting' },
    { id: 'review', label: 'Review' },
    { id: 'completed', label: 'Complete' }
  ];

  const statusDescriptions = {
    started: 'Task has not started.',
    in_progress: 'Task is actively being worked on.',
    review: 'Task is awaiting review/validation.',
    waiting: 'Work cannot continue until the blocker is resolved.',
    completed: 'Task has been completed.'
  };

  const getStageIndex = (st) => wfColumns.findIndex(c => c.id === st);
  const currentIdx = getStageIndex(task.status);
  
  // If waiting (blocked), find the last non-waiting status from history, or default to in_progress
  const getLogicalCurrentIdx = () => {
    if (task.status !== 'waiting') return Math.max(0, currentIdx);
    const lastValid = [...timeline].reverse().find(t => t.type === 'history' && t.new_status !== 'waiting');
    if (lastValid) return Math.max(0, getStageIndex(lastValid.new_status));
    return 1; // Default to In Progress if no history
  };
  const logicalIdx = getLogicalCurrentIdx();

  const handleDragStart = (e) => {
    e.dataTransfer.setData('text/plain', task.status);
    e.currentTarget.style.opacity = '0.5';
  };
  const handleDragEnd = (e) => {
    e.currentTarget.style.opacity = '1';
  };
  const handleDragOver = (e, colId) => {
    e.preventDefault();
    if (colId !== task.status && !(task.status === 'started' && colId !== 'in_progress')) {
      e.currentTarget.style.background = 'var(--surface-hover)';
    }
  };
  const handleDragLeave = (e) => {
    e.currentTarget.style.background = 'transparent';
  };
  const handleDrop = (e, colStatus) => {
    e.preventDefault();
    e.currentTarget.style.background = 'transparent';
    if (task.status !== colStatus) {
      if (task.status === 'started' && colStatus !== 'in_progress') return; // Enforce progression
      setStatus(colStatus);
    }
  };

  const getLastUpdatedInfo = () => {
    if (timeline.length === 0) return { by: task.manager_name || 'System', at: task.created_at };
    const latest = timeline[0];
    return { by: latest.user_name || 'System', at: latest.created_at };
  };
  const lastUpdate = getLastUpdatedInfo();
  
  const lastComment = [...timeline].reverse().find(t => t.type === 'comment');

  return (
    <div style={{ display: 'flex', gap: 16, flexDirection: 'column' }}>
      {/* 1. COMPACT TASK HEADER */}
      <div className="glass panel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 4 }}>
              <span className="tnum" style={{ color: 'var(--ink-1)', fontSize: 16, fontWeight: 700 }}>{task.task_number}</span>
              <span style={{ fontSize: 13, fontWeight: 700, color: task.status === 'waiting' ? 'var(--danger)' : 'var(--accent)' }}>
                {(wfColumns.find(c => c.id === task.status)?.label || (task.status === 'waiting' ? 'Blocked' : task.status)).toUpperCase()}
              </span>
            </div>
            <h2 style={{ margin: 0, fontSize: 20 }}>{task.title}</h2>
          </div>
          
          <button className="btn sm" onClick={() => setIsEditing(true)}>Edit Task</button>
        </div>
        
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', color: 'var(--ink-2)', fontSize: 13, alignItems: 'center' }}>
          <span>{task.priority.charAt(0).toUpperCase() + task.priority.slice(1)}</span>
          <span>·</span>
          <span style={{ fontWeight: 600 }}>{task.project_name || 'Standalone'}</span>
          <span>·</span>
          <span>{task.manager_name}</span>
          <span>·</span>
          <span>Due {task.due_at ? new Date(task.due_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'None'}</span>
        </div>

        {lastComment && (
          <div style={{ marginTop: 4, padding: '10px 14px', background: 'var(--surface-hover)', borderRadius: 8, borderLeft: '3px solid var(--accent)' }}>
            <div style={{ fontSize: 12, color: 'var(--ink-2)', marginBottom: 6, fontWeight: 600 }}>
              Last Update from {lastComment.user_name} ({new Date(lastComment.created_at).toLocaleString()})
            </div>
            <div style={{ fontSize: 14, color: 'var(--ink-1)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', fontStyle: 'italic' }}>
              "{lastComment.content}"
            </div>
          </div>
        )}
      </div>

      {/* 2. WORKFLOW PROGRESS */}
      <div className="glass panel" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <h3 style={{ margin: 0, fontSize: 14, color: 'var(--ink-2)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Workflow</h3>
        
        {/* Horizontal Stepper */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 0, alignItems: 'center', padding: '0 8px' }}>
          {wfColumns.map((col, idx) => {
            const isPast = idx < logicalIdx;
            const isCurrent = idx === logicalIdx;
            const isFuture = idx > logicalIdx;
            
            return (
              <React.Fragment key={col.id}>
                <div 
                  onDragOver={(e) => handleDragOver(e, col.id)}
                  onDragLeave={handleDragLeave}
                  onDrop={(e) => handleDrop(e, col.id)}
                  style={{ 
                    display: 'flex', alignItems: 'center', gap: 10,
                    opacity: isFuture && task.status !== 'waiting' ? 0.6 : 1,
                    fontWeight: isCurrent ? 700 : 600,
                    color: isPast ? 'var(--success)' : (isCurrent ? 'var(--accent-deep)' : 'var(--ink-3)'),
                    padding: '8px 12px', borderRadius: 8, transition: 'background 0.2s',
                    position: 'relative'
                  }}
                >
                  <div style={{ 
                    width: isCurrent ? 24 : 20, height: isCurrent ? 24 : 20, borderRadius: '50%', 
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: isPast ? 'var(--success)' : (isCurrent ? 'var(--accent)' : 'transparent'),
                    border: `2px solid ${isPast ? 'var(--success)' : (isCurrent ? 'var(--accent)' : 'var(--ink-4)')}`,
                    color: '#fff', fontSize: 12
                  }}>
                    {isPast ? '✓' : (isCurrent ? '●' : '○')}
                  </div>
                  <span style={{ fontSize: isCurrent ? 15 : 14 }}>{col.label}</span>
                </div>
                {idx < wfColumns.length - 1 && (
                  <div style={{ flex: 1, height: 2, background: isPast ? 'var(--success)' : 'var(--glass-border)', minWidth: 20, margin: '0 8px' }} />
                )}
              </React.Fragment>
            );
          })}
        </div>

        {/* Current Stage Card / Blocked Exception Card */}
        {task.status === 'waiting' ? (
          <div style={{ border: '1px solid var(--danger)', background: 'var(--surface-soft)', borderRadius: 8, padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--danger)', fontWeight: 700, fontSize: 16 }}>
              <span style={{ fontSize: 20 }}>⚠</span> Blocked
            </div>
            <div style={{ color: 'var(--ink-1)', fontSize: 14 }}>This task is currently blocked and cannot continue.</div>
            <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
              <button className="btn primary" onClick={() => setStatus('in_progress')}>Resume In Progress</button>
                <button className="btn" onClick={() => setStatus('started')}>Back to To Do</button>
            </div>
            <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 8, borderTop: '1px solid var(--glass-border)', paddingTop: 12 }}>
              Updated: {new Date(lastUpdate.at).toLocaleString()} · By: {lastUpdate.by}
            </div>
          </div>
        ) : (
          <div 
            draggable
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
            style={{ 
              border: '1px solid var(--glass-border)', background: 'var(--surface-hover)', borderRadius: 8, padding: 20, 
              display: 'flex', flexDirection: 'column', gap: 12, cursor: 'grab'
            }}
          >
            <div style={{ color: 'var(--ink-2)', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Current Stage
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--accent-deep)', fontWeight: 700, fontSize: 16 }}>
              <span>●</span> {wfColumns.find(c => c.id === task.status)?.label || task.status}
            </div>
            <div style={{ color: 'var(--ink-1)', fontSize: 14 }}>
              {statusDescriptions[task.status]}
            </div>
            
            {/* Contextual Action Buttons */}
            <div style={{ display: 'flex', gap: 12, marginTop: 8, flexWrap: 'wrap' }}>
              {task.status === 'started' && <button className="btn primary" onClick={() => setStatus('in_progress')}>Start Task</button>}
              
              {task.status === 'in_progress' && (
                <>
                  <button className="btn primary" onClick={() => setStatus('review')}>Send to Review</button>
                  <button className="btn" onClick={() => setStatus('waiting')}>Send to Waiting</button>
                    <button className="btn" onClick={() => setStatus('started')}>Back to To Do</button>
                </>
              )}
              
              {task.status === 'review' && (
                <>
                  <button className="btn ok" onClick={() => setStatus('completed')} style={{ fontWeight: 700 }}>Complete Task</button>
                  <button className="btn" onClick={() => setStatus('in_progress')}>Back to In Progress</button>
                </>
              )}
              
              {task.status === 'completed' && <button className="btn" onClick={() => setStatus('in_progress')}>Reopen Task</button>}
            </div>

            <div style={{ fontSize: 12, color: 'var(--ink-3)', marginTop: 8, borderTop: '1px solid var(--glass-border)', paddingTop: 12 }}>
              Updated: {new Date(lastUpdate.at).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })} · {new Date(lastUpdate.at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})} · By {lastUpdate.by}
            </div>
          </div>
        )}
      </div>

      {/* 3. TASK DETAILS / DESCRIPTION */}
      <div className="glass panel">
        <h3 style={{ marginTop: 0, marginBottom: 12 }}>Description</h3>
        <div style={{ fontSize: 14, color: 'var(--ink-1)', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
          {task.description || 'No description provided.'}
        </div>
        {tags.length > 0 && (
          <div className="row" style={{ marginTop: 16, gap: 8, flexWrap: 'wrap' }}>
            {tags.map(t => <span key={t.id} className="badge" style={{ backgroundColor: 'var(--surface-soft)', color: 'var(--ink-2)', border: '1px solid var(--glass-border)' }}>#{t.name}</span>)}
          </div>
        )}
      </div>

      {/* 4 & 5. TEAM AND DEPENDENCIES */}
      <div className="grid2b">
        <div className="glass panel" style={{ display: 'flex', flexDirection: 'column' }}>
          <h3>Team</h3>
          {assigns.length === 0 ? <p className="empty" style={{ padding: '20px 0' }}>No team members assigned.</p> : assigns.map(a => (
            <div key={a.id} className="row" style={{ padding: '8px 0', borderBottom: '1px solid var(--glass-border)' }}>
              <span style={{ flex: 1 }}>{a.name_en}</span>
              <span className="badge" style={{ backgroundColor: 'var(--surface-soft)', color: 'var(--ink-2)' }}>{a.assignment_role}</span>
            </div>
          ))}
          <button className="btn sm" style={{ marginTop: 'auto', alignSelf: 'flex-start' }} onClick={() => setInviting(true)}>+ Invite Team</button>
        </div>
        
        <div className="glass panel">
          <h3>Dependencies & Subtasks</h3>
          {deps.length > 0 && <div style={{ marginBottom: 16 }}>
            <p className="muted" style={{ marginBottom: 8 }}>Dependencies</p>
            {deps.map(d => (
              <div key={d.id} className="row" style={{ padding: '4px 0' }}>
                <span className="tnum">{d.depends_on_task_number}</span>
                <span className={`badge`} style={{ marginLeft: 'auto' }}>{d.depends_on_status}</span>
              </div>
            ))}
          </div>}
          
          {subs.length > 0 && <div>
            <p className="muted" style={{ marginBottom: 8 }}>Subtasks</p>
            {subs.map(s => (
              <div key={s.id} className="row" style={{ padding: '4px 0' }}>
                <Link to={`/tasks/${s.id}`} className="tnum">{s.task_number}</Link>
                <span className="ttitle" style={{ flex: 1, marginLeft: 8 }}>{s.title}</span>
                <span className={`badge`}>{s.status}</span>
              </div>
            ))}
          </div>}
          {deps.length === 0 && subs.length === 0 && <p className="empty" style={{ padding: '20px 0' }}>No links.</p>}
        </div>
      </div>
      
      {/* 6 & 7. TIMELINE AND ATTACHMENTS */}
      <div className="grid2b">
        <div className="glass panel" style={{ display: 'flex', flexDirection: 'column' }}>
          <h3>Timeline & Chat</h3>
          <div style={{ flex: 1, maxHeight: 300, overflowY: 'auto', padding: '10px 0', display: 'flex', flexDirection: 'column', gap: 12 }}>
            {timeline.length === 0 ? <div className="empty">No activity yet.</div> : timeline.map(item => (
              <div key={`${item.type}-${item.id}`} style={{ padding: 10, background: item.type === 'comment' ? 'var(--surface-hover)' : 'var(--surface-soft)', borderRadius: 8, border: '1px solid var(--glass-border)' }}>
                <div className="row" style={{ marginBottom: 4 }}>
                  <strong style={{ fontSize: 13, color: 'var(--ink-1)' }}>{item.user_name}</strong>
                  <span style={{ flex: 1 }} />
                  <span style={{ fontSize: 11, color: 'var(--ink-3)' }}>{timeAgo(item.created_at)}</span>
                </div>
                {item.type === 'history' && <div style={{ fontSize: 12, color: 'var(--ink-3)', marginBottom: 4 }}>Changed status: {(wfColumns.find(c => c.id === item.old_status)?.label || item.old_status)} ➔ {(wfColumns.find(c => c.id === item.new_status)?.label || item.new_status)}</div>}
                <div style={{ fontSize: 14 }}>{item.content}</div>
              </div>
            ))}
          </div>
          <div className="row" style={{ marginTop: 12, borderTop: '1px solid var(--glass-border)', paddingTop: 12 }}>
            <input className="input" style={{ flex: 1, margin: 0 }} placeholder="Write a comment..." value={commentText} onChange={e => setCommentText(e.target.value)} onKeyDown={e => e.key === 'Enter' && postComment()} />
            <button className="btn primary" disabled={commenting || !commentText.trim()} onClick={postComment}>Send</button>
          </div>
        </div>

        <div className="glass panel" style={{ display: 'flex', flexDirection: 'column' }}>
          <div className="row section-title">
            <h3>Attachments</h3>
            <label className="btn sm primary" style={{ cursor: 'pointer', margin: 0 }}>
              {uploading ? 'Uploading...' : 'Upload File'}
              <input type="file" style={{ display: 'none' }} disabled={uploading} onChange={handleFileUpload} />
            </label>
          </div>
          
          <div style={{ flex: 1, overflowY: 'auto', padding: '10px 0' }}>
            {attachments.length === 0 ? <div className="empty">No attachments.</div> : attachments.map(att => (
              <div key={att.id} className="row" style={{ padding: '8px', borderBottom: '1px solid var(--glass-border)', background: 'var(--surface-soft)', borderRadius: 8, marginBottom: 8 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--ink-1)', wordBreak: 'break-all' }}>{att.file_name}</div>
                  <div style={{ fontSize: 11, color: 'var(--ink-3)', marginTop: 4 }}>
                    {(att.file_size / 1024).toFixed(1)} KB • {new Date(att.created_at).toLocaleDateString()}
                  </div>
                </div>
                <button className="btn sm" onClick={() => downloadFile(att.id)}>Download</button>
              </div>
            ))}
          </div>
        </div>
      </div>

      {isEditing && <EditTaskModal task={task} onClose={() => setIsEditing(false)} onUpdated={() => { setIsEditing(false); loadData(); }} />}
      {inviting && (
        <Modal title="Invite Team Member" onClose={() => setInviting(false)}>
          <label className="fld">User ID / Email</label>
          <input className="input" value={inviteUser} onChange={e => setInviteUser(e.target.value)} placeholder="user@domain.com or ID" />
          <label className="fld" style={{ marginTop: 12 }}>Role</label>
          <select className="select" value={inviteRole} onChange={e => setInviteRole(e.target.value)}>
            <option value="watcher">Watcher</option>
            <option value="assignee">Assignee</option>
            <option value="approver">Approver</option>
          </select>
          <div className="modal-actions" style={{ marginTop: 24 }}>
            <button className="btn" onClick={() => setInviting(false)}>Cancel</button>
            <button className="btn primary" onClick={submitInvite} disabled={!inviteUser}>Invite</button>
          </div>
        </Modal>
      )}
      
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
                  await fetch(`/api/tasks/${id}/action`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + localStorage.getItem('token') },
                    body: JSON.stringify({ action: 'comment', comment: `Marked as Waiting/Blocked: ${waitingReason}` })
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

        {confirmComplete && (
        <Modal title="Complete Task?" onClose={() => setConfirmComplete(false)}>
          <p>Are you sure you want to mark this task as completed?</p>
          <div className="modal-actions" style={{ marginTop: 24 }}>
            <button className="btn" onClick={() => setConfirmComplete(false)}>Cancel</button>
            <button className="btn primary ok" onClick={confirmAndComplete}>Yes, Complete</button>
          </div>
        </Modal>
      )}
    </div>
  );
}


 // --- Layout ---
export default function Tasks() {
  const { tr } = useStore();
  const location = useLocation();
  const navigate = useNavigate();
  const path = location.pathname;
  const [creating, setCreating] = useState(null); // object instead of boolean

  useEffect(() => {
    const handleOpen = (e) => {
      if (e && e.detail) setCreating(e.detail);
      else setCreating({}); // generic click
    };
    window.addEventListener('open-new-task', handleOpen);
    return () => window.removeEventListener('open-new-task', handleOpen);
  }, []);
  
  return (
    <div>
      {creating && <NewTaskModal 
        {...creating}
        onClose={() => setCreating(null)} 
        onCreated={() => {
          if (path === '/tasks/my' || path === '/tasks/team' || path === '/tasks') {
            navigate(0);
          }
        }} 
      />}
      <div className="seg" style={{ marginBottom: 16 }}>
        <button className={path === '/tasks' ? 'on' : ''} onClick={() => navigate('/tasks')}>Dashboard</button>
        <button className={path === '/tasks/my' ? 'on' : ''} onClick={() => navigate('/tasks/my')}>My Tasks</button>
        <button className={path === '/tasks/team' ? 'on' : ''} onClick={() => navigate('/tasks/team')}>Manager View</button>
      </div>
      <Routes>
        <Route path="/" element={<TasksDashboard />} />
        <Route path="/my" element={<MyTasks />} />
        <Route path="/team" element={<ManagerTasks />} />
        <Route path="/:id" element={<TaskDetail />} />
      </Routes>
    </div>
  );
}
