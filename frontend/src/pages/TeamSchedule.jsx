import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store.jsx';
import { Avatar, PriorityBadge } from '../ui.jsx';
import { apiGetTasks, apiUpdateTaskSchedule } from '../api.js';

// Constants
const VIEWS = ['Week', 'Day', 'Timeline'];
const DEFAULT_ZOOM = 40; // px per hour

function getStartOfWeek(d) {
  const date = new Date(d);
  const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1);
  date.setDate(diff);
  date.setHours(0, 0, 0, 0);
  return date;
}

export function TeamSchedule() {
  const { lang, tr, users, deptsRaw, user: currentUser } = useStore();
  const navigate = useNavigate();
  
  const [view, setView] = useState('Week');
  const [baseDate, setBaseDate] = useState(() => getStartOfWeek(new Date()));
  const [tasks, setTasks] = useState([]);
  const [busy, setBusy] = useState(false);
  
  // Resource Filters
  const [filterDept, setFilterDept] = useState(currentUser.department_code || '');
  
  // Task Filters
  const [filterSource, setFilterSource] = useState('All');
  
  // Backlog Tray
  const [backlogOpen, setBacklogOpen] = useState(false);
  
  // Zoom level (px per hour)
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);

  const [conflictWarning, setConflictWarning] = useState(null);

  const loadTasks = async () => {
    setBusy(true);
    try {
      const from = new Date(baseDate);
      const to = new Date(baseDate);
      if (view === 'Day') to.setDate(to.getDate() + 1);
      else if (view === 'Timeline') to.setDate(to.getDate() + 14); // 2 weeks for timeline
      else to.setDate(to.getDate() + 7);
      
      const res = await apiGetTasks({ 
        date_from: from.toISOString().split('T')[0],
        date_to: to.toISOString().split('T')[0]
      });
      setTasks(res.items || res.tasks || []);
    } catch (e) {
      console.error(e);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => { loadTasks(); }, [baseDate, view]);

  // Derived days array based on view
  const days = useMemo(() => {
    const arr = [];
    const numDays = view === 'Day' ? 1 : view === 'Week' ? 7 : 14;
    for (let i=0; i<numDays; i++) {
      const d = new Date(baseDate);
      d.setDate(d.getDate() + i);
      arr.push(d);
    }
    return arr;
  }, [baseDate, view]);

  const DAY_WIDTH = zoom * 24;

  const filteredTasks = useMemo(() => {
    return tasks.filter(t => {
      if (filterSource === 'Project') return !!t.project_id;
      if (filterSource === 'Ticket') return !!t.kanban_task_id; 
      if (filterSource === 'Standalone') return !t.project_id && !t.kanban_task_id;
      return true;
    });
  }, [tasks, filterSource]);

  // Split into Assigned and Backlog (Unassigned)
  const backlogTasks = useMemo(() => {
    return filteredTasks.filter(t => !t.primary_assignee_id && t.department_code === filterDept);
  }, [filteredTasks, filterDept]);

  const tasksByUser = useMemo(() => {
    const map = {};
    
    // Sort tasks by start time to help with overlapping logic
    const sorted = [...filteredTasks].filter(t => !!t.primary_assignee_id).sort((a,b) => {
       let sa = new Date(a.start_at || a.created_at);
       let sb = new Date(b.start_at || b.created_at);
       return sa - sb;
    });

    sorted.forEach(t => {
      const uid = t.primary_assignee_id;
      if (!map[uid]) map[uid] = { allDay: [], scheduled: [] };
      
      if (!t.start_at) {
        map[uid].allDay.push(t);
      } else {
        map[uid].scheduled.push(t);
      }
    });

    // Calculate lanes for scheduled tasks to prevent visual overlap
    Object.keys(map).forEach(uid => {
      const lanes = [];
      map[uid].scheduled.forEach(t => {
        const start = new Date(t.start_at).getTime();
        const end = new Date(t.due_at || t.start_at).getTime();
        
        let placed = false;
        for (let i=0; i<lanes.length; i++) {
           const lastTaskInLane = lanes[i][lanes[i].length - 1];
           const lastEnd = new Date(lastTaskInLane.due_at || lastTaskInLane.start_at).getTime();
           if (start >= lastEnd) {
             lanes[i].push(t);
             t._lane = i;
             placed = true;
             break;
           }
        }
        if (!placed) {
           t._lane = lanes.length;
           lanes.push([t]);
        }
      });
      map[uid].maxLanes = lanes.length || 1;
    });

    return map;
  }, [filteredTasks]);

  const displayUsers = useMemo(() => {
    // 11. ZERO-TASK EMPLOYEES: Employees with no tasks must still be selectable.
    // Do not derive the resource list exclusively from visible tasks.
    let list = [...users];
    if (filterDept) list = list.filter(u => u.department_code === filterDept);
    // Sort by name
    list.sort((a,b) => a.name_en?.localeCompare(b.name_en));
    return list;
  }, [users, filterDept]);

  const handleTimelineClick = (e, userId) => {
    const rect = e.currentTarget.getBoundingClientRect();
    let x = e.clientX - rect.left; 
    if (lang === 'ar') x = rect.right - e.clientX; 
    
    const totalHours = x / zoom;
    const clickDate = new Date(baseDate);
    clickDate.setMinutes(clickDate.getMinutes() + totalHours * 60);
    
    const startStr = clickDate.toISOString().substring(0,16).replace('T', ' ');
    const end = new Date(clickDate);
    end.setHours(end.getHours() + 1);
    const endStr = end.toISOString().substring(0,16).replace('T', ' ');

    window.dispatchEvent(new CustomEvent('open-new-task', {
      detail: {
        assigneeId: userId,
        startDate: clickDate.toISOString().split('T')[0],
        startTime: startStr.split(' ')[1],
        endTime: endStr.split(' ')[1]
      }
    }));
  };

  const getTaskStyle = (t) => {
    let start = new Date(t.start_at || t.created_at);
    let end = new Date(t.due_at || t.start_at || t.created_at);
    
    // clamp for display
    let dispStart = new Date(start);
    let dispEnd = new Date(end);
    if (dispStart < baseDate) dispStart = baseDate;
    const maxDate = new Date(baseDate); 
    maxDate.setDate(maxDate.getDate() + (view === 'Day' ? 1 : view === 'Week' ? 7 : 14));
    if (dispEnd > maxDate) dispEnd = maxDate;
    
    const startOffsetHours = (dispStart - baseDate) / (1000 * 60 * 60);
    const durationHours = Math.max(0.5, (dispEnd - dispStart) / (1000 * 60 * 60)); 

    let left = startOffsetHours * zoom;
    let width = durationHours * zoom;
    
    let color = 'var(--accent)';
    if (t.status === 'done' || t.status === 'completed') color = 'var(--success)';
    if (t.status === 'blocked') color = 'var(--danger)';
    
    return {
      position: 'absolute',
      top: 8 + ((t._lane || 0) * 36),
      [lang === 'ar' ? 'right' : 'left']: left,
      width,
      height: 32,
      background: color,
      color: '#fff',
      borderRadius: 4,
      fontSize: 11,
      padding: '4px 6px',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
      cursor: 'grab',
      boxShadow: '0 1px 3px rgba(0,0,0,0.1)',
      border: '1px solid rgba(0,0,0,0.1)'
    };
  };

  // Drag and drop handlers
  const handleDragStart = (e, t) => {
    e.dataTransfer.setData('taskId', t.id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = async (e, targetUserId) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData('taskId');
    if (!taskId) return;
    
    const task = tasks.find(t => String(t.id) === String(taskId));
    if (!task) return;

    // Calculate new time based on X offset
    const rect = e.currentTarget.getBoundingClientRect();
    let x = e.clientX - rect.left; 
    if (lang === 'ar') x = rect.right - e.clientX; 
    
    // Snapping to nearest 30 mins
    const totalHours = x / zoom;
    const snappedHours = Math.floor(totalHours * 2) / 2; 

    const newStart = new Date(baseDate);
    newStart.setMinutes(newStart.getMinutes() + snappedHours * 60);

    // Maintain duration
    const origStart = task.start_at ? new Date(task.start_at).getTime() : new Date().getTime();
    const origDue = task.due_at ? new Date(task.due_at).getTime() : origStart + (1000 * 60 * 60); // Default 1 hour
    const durationMs = origDue - origStart;

    const newDue = new Date(newStart.getTime() + durationMs);

    // Call API
    setConflictWarning(null);
    setBusy(true);
    try {
      await apiUpdateTaskSchedule(taskId, {
        start_at: newStart.toISOString().replace('T', ' ').substring(0, 19),
        due_at: newDue.toISOString().replace('T', ' ').substring(0, 19),
        primary_assignee_id: targetUserId
      });
      await loadTasks();
    } catch (err) {
      if (err.status === 409) {
         setConflictWarning(err.message + (err.conflicts ? ' - ' + err.conflicts.map(c => c.title).join(', ') : ''));
      } else {
         alert('Failed to update schedule: ' + err.message);
      }
    } finally {
      setBusy(false);
    }
  };

  // Fit Week Zoom
  const scheduleContainerRef = useRef(null);
  const fitWeek = () => {
    if (scheduleContainerRef.current) {
      const containerWidth = scheduleContainerRef.current.clientWidth;
      const resourceColWidth = 220;
      const availableGridWidth = containerWidth - resourceColWidth;
      const hoursInWeek = 24 * 7;
      // Calculate max zoom that fits, clamp between 10 and 100
      let newZoom = availableGridWidth / hoursInWeek;
      if (newZoom < 10) newZoom = 10;
      if (newZoom > 100) newZoom = 100;
      setZoom(newZoom);
    }
  };

  return (
    <div className="page" style={{ height: 'calc(100vh - 64px)', display: 'flex', flexDirection: 'column' }}>
      <div className="row section-title" style={{ paddingBottom: 16 }}>
        <h2>{tr('teamSchedule') || 'Team Schedule'}</h2>
        <span style={{flex: 1}}/>
        <div className="row" style={{ gap: 8 }}>
          <div className="btn-group">
            {VIEWS.map(v => (
              <button key={v} className={`btn sm ${view === v ? 'on' : 'ghost'}`} onClick={() => setView(v)}>{v}</button>
            ))}
          </div>
          
          <select className="select sm" value={filterDept} onChange={e=>setFilterDept(e.target.value)}>
            <option value="">All Departments</option>
            {deptsRaw?.map(d => <option key={d.code} value={d.code}>{lang === 'ar' ? d.name_ar : d.name_en}</option>)}
          </select>
          
          <select className="select sm" value={filterSource} onChange={e=>setFilterSource(e.target.value)}>
            <option value="All">All Sources</option>
            <option value="Project">Project Tasks</option>
            <option value="Ticket">Ticket Tasks</option>
            <option value="Standalone">Standalone Tasks</option>
          </select>
          
          <div className="btn-group">
            <button className="btn sm ghost" onClick={() => { const d = new Date(baseDate); d.setDate(d.getDate() - (view==='Day'?1:7)); setBaseDate(d); }}>◀</button>
            <button className="btn sm ghost" onClick={() => setBaseDate(view==='Day' ? new Date() : getStartOfWeek(new Date()))}>Today</button>
            <button className="btn sm ghost" onClick={() => { const d = new Date(baseDate); d.setDate(d.getDate() + (view==='Day'?1:7)); setBaseDate(d); }}>▶</button>
          </div>

          <div className="btn-group">
            <button className="btn sm ghost" onClick={() => setZoom(z => Math.max(10, z - 10))}>-</button>
            <button className="btn sm ghost" onClick={fitWeek}>Fit</button>
            <button className="btn sm ghost" onClick={() => setZoom(z => Math.min(100, z + 10))}>+</button>
          </div>

          <button className={`btn sm ${backlogOpen ? 'on' : 'ghost'}`} onClick={() => setBacklogOpen(!backlogOpen)}>
            Backlog {backlogTasks.length > 0 && <span className="badge">{backlogTasks.length}</span>}
          </button>
        </div>
      </div>
      
      {conflictWarning && (
         <div className="hint" style={{ background: 'var(--danger-light)', color: 'var(--danger)', padding: 12, borderRadius: 8, marginBottom: 16, fontWeight: 'bold' }}>
           ⚠️ {conflictWarning}
         </div>
      )}

      <div style={{ display: 'flex', flex: 1, overflow: 'hidden', gap: 16 }}>
        
        {/* Main Schedule Container - Unified Scroll */}
        <div ref={scheduleContainerRef} className="glass panel" style={{ flex: 1, padding: 0, overflow: 'auto', position: 'relative' }}>
          <div style={{ display: 'flex', flexDirection: 'column', minWidth: 'fit-content' }}>
            
            {/* Sticky Header */}
            <div style={{ display: 'flex', position: 'sticky', top: 0, zIndex: 10, background: 'var(--panel-bg)', borderBottom: '1px solid var(--glass-border)', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}>
              {/* Sticky Top-Left Corner */}
              <div style={{ width: 220, flexShrink: 0, position: 'sticky', left: 0, zIndex: 15, background: 'var(--panel-bg)', borderRight: '1px solid var(--glass-border)', padding: '12px 16px', fontWeight: 'bold', display: 'flex', alignItems: 'center' }}>
                Resources
              </div>
              {/* Dates Grid Header */}
              <div style={{ display: 'flex', width: DAY_WIDTH * days.length }}>
                {days.map((d, i) => (
                  <div key={i} style={{ width: DAY_WIDTH, borderRight: '1px solid var(--glass-border)' }}>
                    <div style={{ padding: '6px 12px', fontWeight: 600, fontSize: 13, borderBottom: '1px solid var(--glass-border)', background: 'var(--surface-soft)', color: 'var(--ink-1)' }}>
                      {d.toLocaleDateString(lang === 'ar' ? 'ar-SA' : 'en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                    </div>
                    <div style={{ display: 'flex', height: 24 }}>
                      {[0,4,8,12,16,20].map(h => (
                        <div key={h} style={{ flex: 1, fontSize: 10, color: 'var(--ink-3)', paddingLeft: 4, borderRight: '1px solid var(--glass-border)' }}>
                          {zoom > 15 && `${h.toString().padStart(2, '0')}:00`}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Body */}
            <div style={{ display: 'flex', position: 'relative' }}>
              {/* Sticky Resources Axis */}
              <div style={{ width: 220, flexShrink: 0, position: 'sticky', left: 0, zIndex: 5, background: 'var(--panel-bg)', borderRight: '1px solid var(--glass-border)' }}>
                {displayUsers.map(u => {
                  const maxLanes = (tasksByUser[u.id] || {}).maxLanes || 1;
                  const rowHeight = Math.max(64, (maxLanes * 36) + 16);
                  return (
                    <div key={u.id} style={{ height: rowHeight, borderBottom: '1px solid var(--glass-border)', display: 'flex', alignItems: 'center', padding: '0 12px', gap: 12, cursor: 'pointer' }} onClick={() => navigate(`/admin`)}>
                      <Avatar id={u.id} size={36} />
                      <div style={{ overflow: 'hidden' }}>
                        <div style={{ fontWeight: 600, fontSize: 13, whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>{lang === 'ar' ? u.name_ar : u.name_en}</div>
                        <div style={{ fontSize: 11, color: 'var(--ink-2)' }}>{u.job_title || u.department_code}</div>
                        <div style={{ fontSize: 10, color: 'var(--accent)' }}>{(tasksByUser[u.id]?.scheduled.length || 0)} tasks</div>
                      </div>
                    </div>
                  );
                })}
              </div>
              
              {/* Grid Area */}
              <div style={{ position: 'relative', width: DAY_WIDTH * days.length }}>
                {/* BG Grid Lines (Behind Tasks) */}
                <div style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, pointerEvents: 'none', display: 'flex' }}>
                   {days.map((d, i) => (
                    <div key={i} style={{ width: DAY_WIDTH, borderRight: '1px solid var(--glass-border)', height: '100%', background: (d.getDay()===5||d.getDay()===6) ? 'var(--surface-hover)' : 'transparent' }} />
                   ))}
                </div>

                {displayUsers.map(u => {
                  const uTasks = tasksByUser[u.id] || { scheduled: [], allDay: [] };
                  const rowHeight = Math.max(64, ((uTasks.maxLanes || 1) * 36) + 16);
                  return (
                    <div 
                      key={u.id} 
                      onDragOver={handleDragOver}
                      onDrop={(e) => handleDrop(e, u.id)}
                      style={{ height: rowHeight, borderBottom: '1px solid var(--glass-border)', position: 'relative' }}
                      onClick={(e) => {
                         if (e.target === e.currentTarget) handleTimelineClick(e, u.id);
                      }}
                    >
                      {/* Unscheduled / All Day Dropzone */}
                      {uTasks.allDay.length > 0 && (
                         <div style={{ position: 'absolute', top: 4, left: 4, right: 4, display: 'flex', gap: 4, overflowX: 'auto', pointerEvents: 'none', zIndex: 10 }}>
                            {uTasks.allDay.map(t => (
                              <div key={t.id} style={{ background: 'var(--ink-4)', fontSize: 10, padding: '2px 6px', borderRadius: 4, pointerEvents: 'auto', cursor: 'grab', color: '#fff', whiteSpace: 'nowrap' }}
                                   draggable onDragStart={(e) => handleDragStart(e, t)}
                                   onClick={(e) => { e.stopPropagation(); navigate(`/tasks/${t.id}`); }}>
                                📅 {t.title}
                              </div>
                            ))}
                         </div>
                      )}
                      
                      {/* Scheduled Tasks */}
                      {uTasks.scheduled.map(t => (
                        <div 
                          key={t.id} 
                          style={getTaskStyle(t)}
                          draggable
                          onDragStart={(e) => handleDragStart(e, t)}
                          onClick={(e) => { e.stopPropagation(); navigate(`/tasks/${t.id}`); }}
                          title={`${t.title}\n${new Date(t.start_at).toLocaleString()} - ${new Date(t.due_at).toLocaleString()}`}
                        >
                          <div style={{ fontWeight: 600 }}>
                            {t.project_id && '📁 '}
                            {t.kanban_task_id && '🎫 '}
                            {t.title}
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            </div>

          </div>
        </div>

        {/* Backlog Tray */}
        {backlogOpen && (
          <div className="glass panel" style={{ width: 300, flexShrink: 0, display: 'flex', flexDirection: 'column', padding: 0 }}>
            <div style={{ padding: '16px', borderBottom: '1px solid var(--glass-border)', background: 'var(--surface-soft)' }}>
              <h3 style={{ margin: 0, fontSize: 16 }}>Backlog</h3>
              <div style={{ fontSize: 12, color: 'var(--ink-2)' }}>Drag unassigned tasks onto the schedule</div>
            </div>
            <div style={{ flex: 1, overflowY: 'auto', padding: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
              {backlogTasks.length === 0 ? (
                <div style={{ textAlign: 'center', padding: 20, color: 'var(--ink-3)', fontSize: 13 }}>
                  No unassigned tasks in this department.
                </div>
              ) : (
                backlogTasks.map(t => (
                  <div 
                    key={t.id}
                    draggable
                    onDragStart={(e) => handleDragStart(e, t)}
                    style={{ background: '#fff', border: '1px solid var(--glass-border)', padding: 12, borderRadius: 6, cursor: 'grab', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}
                    onClick={() => navigate(`/tasks/${t.id}`)}
                  >
                    <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>{t.title}</div>
                    <div style={{ fontSize: 11, color: 'var(--ink-2)', display: 'flex', justifyContent: 'space-between' }}>
                      <span>{t.project_id ? 'Project' : t.kanban_task_id ? 'Ticket' : 'Standalone'}</span>
                      <PriorityBadge p={t.priority} />
                    </div>
                    {t.due_at && <div style={{ fontSize: 11, color: 'var(--danger)', marginTop: 4 }}>Due: {new Date(t.due_at).toLocaleDateString()}</div>}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
