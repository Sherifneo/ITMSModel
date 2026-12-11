const fs = require('fs');
let code = fs.readFileSync('frontend/src/pages/Tasks.jsx', 'utf8');

// 1. Safe guard all t.status.replace
code = code.replace(/\{t\.status\.replace\('/g, "{(t.status || 'started').replace('");

// 2. Restore DeleteTaskModal in MyTasks
const myTasksTarget = `              {!loading && tasks.length === 0 && <tr><td colSpan="7" className="empty">No tasks found.</td></tr>}
            </tbody>
          </table>
          </div>
          
        </div>
      );
    }`;

const myTasksReplacement = `              {!loading && tasks.length === 0 && <tr><td colSpan="7" className="empty">No tasks found.</td></tr>}
            </tbody>
          </table>
        </div>
        {taskToDelete && <DeleteTaskModal task={taskToDelete} onClose={() => setTaskToDelete(null)} onSuccess={() => { setTaskToDelete(null); window.location.reload(); }} />}
      </div>
    );
  }`;

code = code.replace(myTasksTarget, myTasksReplacement);

fs.writeFileSync('frontend/src/pages/Tasks.jsx', code);
