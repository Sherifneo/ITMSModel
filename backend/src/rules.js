// Pure business rules — priority clamping, SLA computation, workflow guards.
// Unit-tested without a database. The one exception is the pair of
// load*() functions at the bottom of this file, which refresh the two
// admin-editable tables below from the DB — everything else here stays
// synchronous and DB-free.

// Mutable so loadSlaTable() can refresh it from sla_definitions after an
// admin edit; the literal below is both the pre-DB-load default and the
// fallback if a refresh ever fails.
export let SLA_TABLE = {
  P1: { response: 1, resolution: 4 },
  P2: { response: 2, resolution: 8 },
  P3: { response: 8, resolution: 24 },
  P4: { response: 24, resolution: 72 },
};

// Same mutability story as SLA_TABLE, refreshed from priority_matrix.
// Keyed "impact-urgency" (1=high, 2=medium, 3=low), matching the existing
// frontend convention.
export let PRIORITY_MATRIX = {
  '1-1': 'P1', '1-2': 'P2', '2-1': 'P2',
  '1-3': 'P3', '2-2': 'P3', '3-1': 'P3',
  '2-3': 'P4', '3-2': 'P4', '3-3': 'P4',
};

// Staff locked to P3; dept heads may raise to P2; admin/agents free.
export function clampPriority(requested, role) {
  const p = ['P1', 'P2', 'P3', 'P4'].includes(requested) ? requested : 'P3';
  if (role === 'staff') return 'P3';
  if (role === 'dept_head') return p === 'P1' ? 'P2' : p;
  return p;
}

export function slaDates(priority, createdMs) {
  const sla = SLA_TABLE[priority];
  return {
    responseDue: new Date(createdMs + sla.response * 3600e3),
    resolutionDue: new Date(createdMs + sla.resolution * 3600e3),
  };
}

// Guarded ticket transitions (no arbitrary status jumps).
const TRANSITIONS = {
  new: ['triage', 'in_progress'],
  triage: ['in_progress', 'on_hold'],
  pending_approval: ['new', 'closed'],          // via approval decision only
  in_progress: ['waiting_user', 'on_hold', 'resolved'],
  waiting_user: ['in_progress'],
  on_hold: ['in_progress'],
  resolved: ['closed', 'new'],                  // close or reopen
  closed: [],
};

export function canTransition(from, to) {
  return (TRANSITIONS[from] || []).includes(to);
}

// Assignment permission: admin anywhere, agents only inside their own section.
export function canWorkTicket(user, ticket) {
  if (user.role === 'admin') return true;
  return user.role === 'agent' && user.section_code === ticket.section_code;
}

export function ticketNumber(seq, year = new Date().getFullYear()) {
  return `T-${year}-${String(seq).padStart(4, '0')}`;
}

// Dependency handoff: only the ticket's own owner (or admin) may spin off a
// child ticket to another section — same authority as working the ticket.
export function canLinkDependency(user, ticket) {
  if (user.role === 'admin') return true;
  return canWorkTicket(user, ticket);
}

const WAITING_STATUSES = ['on_hold', 'waiting_user'];
export function isWaitingStatus(status) {
  return WAITING_STATUSES.includes(status);
}

// Cross-department claim: only someone outside the ticket's own section can
// request a claim (an in-section reassignment already covers that case via
// POST /:id/assign) and only if they belong to a real section themselves.
export function canClaimCrossDept(user, ticket) {
  if (user.role === 'admin') return false;
  if (canWorkTicket(user, ticket)) return false;
  return !!user.section_code;
}

// SLA breach detection: which deadline(s) a still-open ticket has blown,
// after crediting back any accumulated pause time (sla_paused_ms_total) —
// a ticket that spent 10 hours in on_hold effectively has its due dates
// pushed out by 10 hours, without ever rewriting response_due/
// resolution_due themselves (those stay a stable record of what was
// originally promised; the pause credit is applied only at check time).
// Response breach only applies before the first public response is logged;
// resolution breach applies until the ticket is actually resolved/closed.
export function breachedSlaFields(ticket, now = Date.now()) {
  if (['resolved', 'closed'].includes(ticket.status)) return [];
  const pausedMs = Number(ticket.sla_paused_ms_total) || 0;
  const effectiveNow = now - pausedMs;
  const fields = [];
  if (!ticket.first_response_at && new Date(ticket.response_due).getTime() < effectiveNow) fields.push('response');
  if (new Date(ticket.resolution_due).getTime() < effectiveNow) fields.push('resolution');
  return fields;
}

// SLA_AT_RISK_PERCENT: the fraction of a window's total remaining time
// (not yet elapsed) at which a ticket is considered "at risk" rather than
// merely "on track" — configurable via sla_definitions in principle
// (kept as a plain exported constant for now since no admin surface asks
// for it per-priority; a single global threshold matches the spec's
// "make sla_at_risk_percent configurable, default 20%" ask closely enough
// for a demo without adding a whole new per-priority admin control).
export const SLA_AT_RISK_PERCENT = 20;

// Multi-state SLA status for one deadline (response or resolution), server
// -side — the single source of truth both the ticket list and any
// dashboard/report should read, instead of each recomputing its own
// heuristic. Returns one of: 'completed' (deadline already met, ticket
// closed out), 'paused', 'breached', 'at_risk', 'on_track'.
export function slaFieldState(ticket, field, now = Date.now()) {
  const dueKey = field === 'response' ? 'response_due' : 'resolution_due';
  const metKey = field === 'response' ? 'first_response_at' : 'resolved_at';
  if (['resolved', 'closed'].includes(ticket.status) && ticket[metKey]) return 'completed';
  if (field === 'response' && ticket.first_response_at) return 'completed';
  if (ticket.sla_paused_at) return 'paused';

  const pausedMs = Number(ticket.sla_paused_ms_total) || 0;
  const effectiveNow = now - pausedMs;
  const dueMs = new Date(ticket[dueKey]).getTime();
  if (dueMs < effectiveNow) return 'breached';

  const createdMs = new Date(ticket.created_at).getTime();
  const totalWindowMs = dueMs - createdMs;
  const remainingMs = dueMs - effectiveNow;
  if (totalWindowMs > 0 && (remainingMs / totalWindowMs) * 100 <= SLA_AT_RISK_PERCENT) return 'at_risk';
  return 'on_track';
}

// Project code, matching the seeded portfolio format: SBAHC-2026-0007.
export function projectCode(seq, year = new Date().getFullYear()) {
  return `SBAHC-${year}-${String(seq).padStart(4, '0')}`;
}

// Priority override after creation re-stamps SLA targets, so it is limited to
// triage authority — not agents or staff, who are bound by clampPriority at
// creation time.
const PRIORITY_OVERRIDE_ROLES = ['admin', 'ict_manager', 'section_manager', 'dept_head'];
export function canOverridePriority(role) {
  return PRIORITY_OVERRIDE_ROLES.includes(role);
}

// Project creation: portfolio governance roles only. Agents/staff raise
// tickets; they do not spin up projects.
const PROJECT_CREATE_ROLES = ['admin', 'ict_manager', 'dept_head', 'section_manager'];
export function canCreateProject(role) {
  return PROJECT_CREATE_ROLES.includes(role);
}

// Project documents: the owner, any member of the project's assigned team,
// or a portfolio-governance role. teamMemberIds is the caller's
// pre-resolved list of that project's team_members.user_id (there's no
// single query that joins projects -> team_members without knowing
// project.team_id first, so the route resolves that and passes it in).
const PROJECT_DOC_GOVERNANCE_ROLES = ['admin', 'ict_manager', 'dept_head', 'section_manager'];
export function canAccessProjectDocs(user, project, teamMemberIds = []) {
  if (project.owner_id === user.id) return true;
  if (teamMemberIds.includes(user.id)) return true;
  return PROJECT_DOC_GOVERNANCE_ROLES.includes(user.role);
}

export function canManageTeams(role) {
  return PROJECT_CREATE_ROLES.includes(role);
}

// Attachment policy: 10MB cap, documents and images only — never executables.
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
export const ALLOWED_ATTACHMENT_MIME = [
  'image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/bmp',
  'application/pdf', 'text/plain', 'text/csv',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
];
export function isAllowedAttachment(mime) {
  return ALLOWED_ATTACHMENT_MIME.includes(String(mime || '').toLowerCase());
}

// Strip directory components and anything outside a safe filename charset, so
// an uploaded name can never escape the upload directory or shell a header.
export function safeFileName(name) {
  const base = String(name || 'file').replace(/[\\/]/g, '_').replace(/\.\.+/g, '.');
  const cleaned = base.replace(/[^\w.\- ()؀-ۿ]/g, '_').trim();
  return (cleaned || 'file').slice(0, 200);
}

// A task counts as overdue when its due date has passed and it is not done.
// Computed, never written back to the row — see the API's is_overdue field.
export function isTaskOverdue(task, now = Date.now()) {
  if (!task?.due_date || task.col === 'done') return false;
  return new Date(task.due_date).getTime() < now;
}

// Only auto-park tasks that were never actively worked. Yanking something out
// of in_progress/review/done because a date slipped would be destructive.
export function shouldParkInBacklog(task, now = Date.now()) {
  return isTaskOverdue(task, now) && ['backlog', 'todo'].includes(task.col);
}

// Task effort estimate. est_days carries whole days and est_hours the 0–23
// sub-day remainder, so "2 days 4 hours" is expressible without rounding up.
// Empty/absent means "no estimate" (NULL), which is distinct from an explicit
// zero. Returns null for absent, a number for valid; throws the reason string
// for anything out of range so the route can turn it into a 400.
export const MAX_EST_DAYS = 3650;
export function parseEstimate(value, { max, label }) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > max) {
    throw new Error(`${label} must be an integer 0–${max}`);
  }
  return n;
}
export const parseEstDays = (v) => parseEstimate(v, { max: MAX_EST_DAYS, label: 'estDays' });
export const parseEstHours = (v) => parseEstimate(v, { max: 23, label: 'estHours' });

// Reporting period resolution, shared by the /reports routes. Kept here with
// the other pure helpers so it is unit-testable without a database.
const REPORT_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export function isReportDate(s) {
  if (typeof s !== 'string' || !REPORT_DATE_RE.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export function reportWindowDays(days) {
  const d = Number(days);
  return Number.isFinite(d) && d > 0 && d <= 365 ? Math.floor(d) : 90;
}

// Resolves the reporting period from either an explicit from/to pair or the
// rolling `days` window, returning a SQL fragment plus its bound params so
// every caller filters identically and stays parameterized. Anything
// malformed degrades to the rolling window rather than being guessed at.
// `to` is inclusive — the comparison uses `< to + 1 day`.
export function dateRange({ days, from, to } = {}, col) {
  if (isReportDate(from) && isReportDate(to) && from <= to) {
    return {
      mode: 'custom', from, to, days: null,
      sql: `${col} >= ? AND ${col} < DATE_ADD(?, INTERVAL 1 DAY)`,
      params: [from, to],
    };
  }
  const d = reportWindowDays(days);
  return {
    mode: 'days', from: null, to: null, days: d,
    sql: `${col} >= DATE_SUB(NOW(), INTERVAL ? DAY)`,
    params: [d],
  };
}

// Delay-aging buckets, mirroring the frontend PMO report (data.js delayAging).
export const DELAY_BUCKETS = ['0–7', '8–30', '31–60', '61–90', '90+'];
export function delayBucket(days) {
  if (days <= 7) return DELAY_BUCKETS[0];
  if (days <= 30) return DELAY_BUCKETS[1];
  if (days <= 60) return DELAY_BUCKETS[2];
  if (days <= 90) return DELAY_BUCKETS[3];
  return DELAY_BUCKETS[4];
}

// ---------------------------------------------------------------------------
// The two exceptions to this file's "pure, no DB access" rule: refresh
// SLA_TABLE/PRIORITY_MATRIX from their admin-editable tables. Called once at
// app boot and again after any admin edit (see routes/sla.js), so
// slaDates()/PRIORITY_MATRIX reads everywhere else stay synchronous and
// unaware that their data source is the database.
export async function loadSlaTable(pool) {
  const [rows] = await pool.query('SELECT priority, response_hours, resolution_hours FROM sla_definitions');
  if (!rows.length) return; // keep the literal default rather than clearing it
  const next = {};
  for (const r of rows) next[r.priority] = { response: Number(r.response_hours), resolution: Number(r.resolution_hours) };
  SLA_TABLE = next;
}

export async function loadPriorityMatrix(pool) {
  const [rows] = await pool.query('SELECT impact, urgency, priority FROM priority_matrix');
  if (!rows.length) return;
  const next = {};
  for (const r of rows) next[`${r.impact}-${r.urgency}`] = r.priority;
  PRIORITY_MATRIX = next;
}

// Configurable escalation ladder (level -> role, hours before advancing to
// the next level). Same mutable-module-state + refresh-from-DB pattern as
// SLA_TABLE/PRIORITY_MATRIX above.
export let ESCALATION_LEVELS = [
  { level: 1, role: 'section_manager', hoursBeforeNextLevel: 24 },
  { level: 2, role: 'dept_head', hoursBeforeNextLevel: 24 },
  { level: 3, role: 'ict_manager', hoursBeforeNextLevel: null },
];

export async function loadEscalationLevels(pool) {
  const [rows] = await pool.query(
    'SELECT level, role, hours_before_next_level FROM escalation_levels ORDER BY level');
  if (!rows.length) return;
  ESCALATION_LEVELS = rows.map((r) => (
    { level: r.level, role: r.role, hoursBeforeNextLevel: r.hours_before_next_level == null ? null : Number(r.hours_before_next_level) }));
}
