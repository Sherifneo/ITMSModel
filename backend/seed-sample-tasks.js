import { pool as db } from './src/db.js';

async function seed() {
  console.log('Seeding sample multi-level tasks for May, June, July 2026...');
  
  // Try to find the system administrator user to assign tasks to
  const [users] = await db.query('SELECT id FROM users LIMIT 1');
  const assignee_id = users.length > 0 ? users[0].id : null;

  if (!assignee_id) {
    console.log('No users found in database to assign tasks to. Aborting.');
    process.exit(1);
  }

  // Helper to generate task numbers
  async function generateTaskNumber() {
    const year = new Date().getFullYear();
    await db.query(
      `INSERT INTO task_number_sequences (sequence_year, last_number) VALUES (?, 1)
       ON DUPLICATE KEY UPDATE last_number = last_number + 1`,
      [year]
    );
    const [row] = await db.query(`SELECT last_number FROM task_number_sequences WHERE sequence_year = ?`, [year]);
    const num = row[0].last_number;
    return `TSK-${year}-${num.toString().padStart(4, '0')}`;
  }

  const projects = [
    { title: 'Server Infrastructure Upgrade (May)', start: '2026-05-05 09:00:00', due: '2026-05-25 17:00:00' },
    { title: 'Q2 Performance Review Setup (June)', start: '2026-06-10 09:00:00', due: '2026-06-30 17:00:00' },
    { title: 'Database Migration Phase 1 (July)', start: '2026-07-05 09:00:00', due: '2026-07-28 17:00:00' }
  ];

  for (const p of projects) {
    const parentNum = await generateTaskNumber();
    const [res] = await db.query(`
      INSERT INTO tasks (
        task_number, title, description, priority, status, 
        start_at, due_at, creator_id, manager_id
      ) VALUES (?, ?, ?, 'High', 'in_progress', ?, ?, ?, ?)
    `, [parentNum, p.title, `Overall parent task for ${p.title}`, p.start, p.due, assignee_id, assignee_id]);

    const parentId = res.insertId;
    
    await db.query(`INSERT INTO task_assignments (task_id, user_id, assignment_role, assigned_by) VALUES (?, ?, 'primary', ?)`, [parentId, assignee_id, assignee_id]);

    // Subtask 1: Planning
    const sub1 = await generateTaskNumber();
    const [res1] = await db.query(`
      INSERT INTO tasks (
        task_number, title, description, priority, status, 
        start_at, due_at, creator_id, manager_id, parent_task_id
      ) VALUES (?, ?, ?, 'Medium', 'completed', ?, ?, ?, ?, ?)
    `, [sub1, `Phase 1: Planning for ${p.title}`, 'Initial planning and scoping.', p.start, p.start, assignee_id, assignee_id, parentId]);
    await db.query(`INSERT INTO task_assignments (task_id, user_id, assignment_role, assigned_by) VALUES (?, ?, 'primary', ?)`, [res1.insertId, assignee_id, assignee_id]);

    // Subtask 2: Execution
    const sub2 = await generateTaskNumber();
    const [res2] = await db.query(`
      INSERT INTO tasks (
        task_number, title, description, priority, status, 
        start_at, due_at, creator_id, manager_id, parent_task_id
      ) VALUES (?, ?, ?, 'High', 'in_progress', ?, ?, ?, ?, ?)
    `, [sub2, `Phase 2: Execution for ${p.title}`, 'Actual work implementation.', p.start, p.due, assignee_id, assignee_id, parentId]);
    await db.query(`INSERT INTO task_assignments (task_id, user_id, assignment_role, assigned_by) VALUES (?, ?, 'primary', ?)`, [res2.insertId, assignee_id, assignee_id]);
    
    // Subtask 3: Review (Waiting)
    const sub3 = await generateTaskNumber();
    const [res3] = await db.query(`
      INSERT INTO tasks (
        task_number, title, description, priority, status, 
        start_at, due_at, creator_id, manager_id, parent_task_id, waiting_reason
      ) VALUES (?, ?, ?, 'Medium', 'waiting', ?, ?, ?, ?, ?, 'approval')
    `, [sub3, `Phase 3: Final Review for ${p.title}`, 'Awaiting approval from management.', p.due, p.due, assignee_id, assignee_id, parentId]);
    await db.query(`INSERT INTO task_assignments (task_id, user_id, assignment_role, assigned_by) VALUES (?, ?, 'primary', ?)`, [res3.insertId, assignee_id, assignee_id]);
  }

  console.log('Seed complete! 3 Parent Tasks and 9 Subtasks created.');
  process.exit(0);
}

seed().catch(err => {
  console.error('Seeding failed:', err);
  process.exit(1);
});


