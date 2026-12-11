// One-time seed: org structure, users, service catalogue, and the migrated ERP
// project portfolio — sourced from the frontend data layer (single source of
// truth for the demo contract), not hard-coded here. Idempotent: skips rows
// that already exist. Requires SEED_DEFAULT_PASSWORD for initial local
// accounts (users must change it; AD sync replaces local auth later).
import mysql from 'mysql2/promise';
import { config } from './src/config.js';
import { hashPassword } from './src/authcore.js';
import {
  DEPARTMENTS, SECTIONS, USERS, CATEGORIES, PROJECTS, TICKETS, findCat, findSub, SLA, WORKFLOW_APPROVER,
} from './seed-data.js';

const defaultPassword = process.env.SEED_DEFAULT_PASSWORD;
if (!defaultPassword || defaultPassword.length < 10) {
  console.error('Set SEED_DEFAULT_PASSWORD (min 10 chars) before seeding.');
  process.exit(1);
}

const conn = await mysql.createConnection({
  host: config.db.host, port: config.db.port, user: config.db.user,
  password: config.db.password, database: config.db.name, charset: 'utf8mb4',
});

for (const d of DEPARTMENTS) {
  await conn.query('INSERT IGNORE INTO departments (code, name_en, name_ar) VALUES (?,?,?)', [d.code, d.en, d.ar]);
}
for (const s of SECTIONS) {
  await conn.query('INSERT IGNORE INTO sections (code, dept_code, name_en, name_ar) VALUES (?,?,?,?)', [s.code, s.dept, s.en, s.ar]);
}

const roleMap = {
  admin: 'admin', dept_head: 'dept_head', agent: 'agent', staff: 'staff',
  section_manager: 'section_manager', ict_manager: 'ict_manager', auditor: 'auditor',
};
const idMap = {}; // demo user id → db id
for (const u of USERS) {
  const role = u.id === 13 ? 'ict_manager' : roleMap[u.role]; // Vijay = ICT Manager (workflow approver)
  const hash = await hashPassword(defaultPassword);
  await conn.query(
    `INSERT INTO users (email, name_en, name_ar, title_en, title_ar, role, dept_code, section_code, password_hash, personnel_number)
     VALUES (?,?,?,?,?,?,?,?,?,?)
     ON DUPLICATE KEY UPDATE name_en = VALUES(name_en), title_en = VALUES(title_en),
       title_ar = VALUES(title_ar), personnel_number = VALUES(personnel_number)`,
    [u.email, u.name, u.ar, u.title.en, u.title.ar, role, u.dept, u.section, hash, u.personnelNumber || null]);
  const [[row]] = await conn.query('SELECT id FROM users WHERE email = ?', [u.email]);
  idMap[u.id] = row.id;
}

for (const c of CATEGORIES) {
  await conn.query('INSERT IGNORE INTO service_categories (code, section_code, name_en, name_ar, icon) VALUES (?,?,?,?,?)',
    [c.code, c.section, c.en, c.ar, c.icon]);
  for (const s of c.sub) {
    await conn.query('INSERT IGNORE INTO service_subcategories (code, category_code, name_en, name_ar, requires_approval) VALUES (?,?,?,?,?)',
      [s.code, c.code, s.en, s.ar, s.approval ? 1 : 0]);
  }
}

for (const p of PROJECTS) {
  await conn.query(
    `INSERT IGNORE INTO projects (code, legacy_no, name_en, name_ar, dept_code, program, owner_id, stakeholder,
       team_note, status, stage, completion, priority, is_delayed, delay_reason_en, delay_reason_ar, planned_start)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [p.code, p.legacy, p.name.en, p.name.ar, p.dept, p.program, idMap[p.owner], p.stakeholder,
      p.team, p.status, p.level || null, p.completion, p.priority, p.delayed ? 1 : 0,
      p.delayReason?.en ?? null, p.delayReason?.ar ?? null, p.start?.slice(0, 10) || null]);
  const [[proj]] = await conn.query('SELECT id FROM projects WHERE code = ?', [p.code]);
  for (const m of p.ms || []) {
    await conn.query(
      `INSERT INTO project_milestones (project_id, name_en, name_ar, planned_date, status)
       SELECT ?,?,?,?,? FROM DUAL WHERE NOT EXISTS
         (SELECT 1 FROM project_milestones WHERE project_id = ? AND name_en = ?)`,
      [proj.id, m.en, m.ar, m.date, m.st, proj.id, m.en]);
  }
  for (const t of p.tasks || []) {
    await conn.query(
      `INSERT INTO project_tasks (project_id, title_en, title_ar, col, assignee_id)
       SELECT ?,?,?,?,? FROM DUAL WHERE NOT EXISTS
         (SELECT 1 FROM project_tasks WHERE project_id = ? AND title_en = ?)`,
      [proj.id, t.title.en, t.title.ar, t.col, t.assignee ? idMap[t.assignee] : null, proj.id, t.title.en]);
  }
}

if (Object.keys(idMap).length !== USERS.length) {
  console.error(`idMap incomplete: ${Object.keys(idMap).length}/${USERS.length} users mapped — aborting before ticket insert.`);
  process.exit(1);
}

for (const t of TICKETS) {
  const cat = findCat(t.cat1);
  const sub = findSub(t.cat1, t.cat2);
  if (!cat || !sub) continue; // seed data drift guard — skip rather than crash the whole run
  if (!idMap[t.requester]) { console.error(`ticket ${t.number}: unmapped requester ${t.requester} — skipping`); continue; }
  const sla = SLA[t.priority];
  const created = new Date(t.createdAt);
  const respDue = new Date(created.getTime() + sla.response * 3600e3);
  const resDue = new Date(created.getTime() + sla.resolution * 3600e3);
  const [ins] = await conn.query(
    `INSERT IGNORE INTO tickets (number, request_type, category_code, subcategory_code, section_code,
       title, description, requester_id, dept_code, priority, status, assignee_id,
       response_due, resolution_due, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [t.number, t.requestType, t.cat1, t.cat2, cat.section,
      t.title.en, t.desc.en, idMap[t.requester], t.dept, t.priority, t.status,
      t.assignee ? idMap[t.assignee] : null, respDue, resDue, created]);
  const ticketId = ins.insertId;
  if (!ticketId) continue; // already existed (INSERT IGNORE hit the unique number)

  for (const c of t.comments || []) {
    await conn.query('INSERT INTO ticket_comments (ticket_id, author_id, body, created_at) VALUES (?,?,?,?)',
      [ticketId, idMap[c.by], c.text.en, new Date(c.at)]);
  }
  for (const h of t.history || []) {
    await conn.query('INSERT INTO ticket_history (ticket_id, event, detail, created_at) VALUES (?,?,?,?)',
      [ticketId, 'seed', h.text.en, new Date(h.at)]);
  }
  if (t.approval) {
    await conn.query(
      `INSERT INTO approvals (kind, entity_id, requested_by, approver_id, state, decided_at, created_at)
       VALUES ('ticket', ?, ?, ?, ?, ?, ?)`,
      [ticketId, idMap[t.requester], idMap[WORKFLOW_APPROVER], t.approval.state,
        t.approval.at ? new Date(t.approval.at) : null, created]);
  }
  if (t.reassign?.state === 'pending' && t.assignee) {
    await conn.query(
      `INSERT INTO approvals (kind, entity_id, requested_by, approver_id, state, created_at)
       VALUES ('reassignment', ?, ?, ?, 'pending', ?)`,
      [ticketId, idMap[t.reassign.requestedBy], idMap[t.assignee], new Date(t.reassign.at)]);
  }
}

const [[{ u }]] = await conn.query('SELECT COUNT(*) AS u FROM users');
const [[{ p }]] = await conn.query('SELECT COUNT(*) AS p FROM projects');
const [[{ tk }]] = await conn.query('SELECT COUNT(*) AS tk FROM tickets');
console.log(`Seed complete: ${u} users, ${p} projects, ${tk} tickets. Default password set — rotate before wider UAT.`);
await conn.end();
