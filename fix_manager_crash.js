const fs = require('fs');
let code = fs.readFileSync('frontend/src/pages/Tasks.jsx', 'utf8');

// Fix ManagerTasks crash - specifically targeting the block inside ManagerTasks
const target = `            </tbody>
          </table>
          </div>
          {taskToDelete && <DeleteTaskModal task={taskToDelete} onClose={() => setTaskToDelete(null)} onSuccess={() => { setTaskToDelete(null); window.location.reload(); }} />}
        </div>
    );
  }
  
  
  function EditTaskModal`;

const replacement = `            </tbody>
          </table>
        </div>
      </div>
    );
  }
  
  
  function EditTaskModal`;

code = code.replace(target, replacement);

// Fix button styling for rollbacks
code = code.replace(/className="btn ghost danger"/g, 'className="btn"');
code = code.replace(/className="btn danger ghost"/g, 'className="btn"');

fs.writeFileSync('frontend/src/pages/Tasks.jsx', code);
