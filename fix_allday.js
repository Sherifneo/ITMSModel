const fs = require('fs');
let code = fs.readFileSync('frontend/src/pages/TeamSchedule.jsx', 'utf8');

const target = `{/* Scheduled Tasks */}`;

const replacement = `{/* Unscheduled / All Day Dropzone */}
                      {uTasks.allDay.length > 0 && (
                         <div style={{ position: 'absolute', top: 4, left: 4, right: 4, display: 'flex', gap: 4, overflowX: 'auto', pointerEvents: 'none', zIndex: 10 }}>
                            {uTasks.allDay.map(t => (
                              <div key={t.id} style={{ background: 'var(--ink-4)', fontSize: 10, padding: '2px 6px', borderRadius: 4, pointerEvents: 'auto', cursor: 'grab', color: '#fff', whiteSpace: 'nowrap' }}
                                   draggable onDragStart={(e) => handleDragStart(e, t)}
                                   onClick={(e) => { e.stopPropagation(); navigate(\`/tasks/\${t.id}\`); }}>
                                📅 {t.title}
                              </div>
                            ))}
                         </div>
                      )}
                      
                      {/* Scheduled Tasks */}`;

code = code.replace(target, replacement);
fs.writeFileSync('frontend/src/pages/TeamSchedule.jsx', code);
