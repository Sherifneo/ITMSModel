import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  clampPriority, slaDates, canTransition, canWorkTicket, ticketNumber, SLA_TABLE,
  projectCode, canOverridePriority, canCreateProject, canManageTeams,
  isAllowedAttachment, safeFileName, isTaskOverdue, shouldParkInBacklog,
  delayBucket, MAX_ATTACHMENT_BYTES, parseEstDays, parseEstHours,
  canLinkDependency, isWaitingStatus, canClaimCrossDept, breachedSlaFields,
  canAccessProjectDocs, slaFieldState, SLA_AT_RISK_PERCENT,
} from '../src/rules.js';
import { hashPassword, verifyPassword, newToken, hashToken } from '../src/authcore.js';

test('staff always locked to P3', () => {
  for (const p of ['P1', 'P2', 'P3', 'P4', 'junk']) assert.equal(clampPriority(p, 'staff'), 'P3');
});

test('dept_head capped at P2', () => {
  assert.equal(clampPriority('P1', 'dept_head'), 'P2');
  assert.equal(clampPriority('P2', 'dept_head'), 'P2');
  assert.equal(clampPriority('P4', 'dept_head'), 'P4');
});

test('admin and agents unrestricted', () => {
  assert.equal(clampPriority('P1', 'admin'), 'P1');
  assert.equal(clampPriority('P1', 'agent'), 'P1');
});

test('invalid priority falls back to P3', () => {
  assert.equal(clampPriority(undefined, 'admin'), 'P3');
});

test('SLA dates derive from the table', () => {
  const t0 = Date.parse('2026-08-15T08:00:00Z');
  for (const p of Object.keys(SLA_TABLE)) {
    const { responseDue, resolutionDue } = slaDates(p, t0);
    assert.equal(responseDue.getTime() - t0, SLA_TABLE[p].response * 3600e3);
    assert.equal(resolutionDue.getTime() - t0, SLA_TABLE[p].resolution * 3600e3);
  }
});

test('workflow guards block arbitrary jumps', () => {
  assert.ok(canTransition('new', 'in_progress'));
  assert.ok(canTransition('in_progress', 'waiting_user'));
  assert.ok(canTransition('waiting_user', 'in_progress'));
  assert.ok(canTransition('resolved', 'closed'));
  assert.ok(canTransition('resolved', 'new')); // reopen
  assert.ok(!canTransition('new', 'resolved'));
  assert.ok(!canTransition('closed', 'in_progress'));
  assert.ok(!canTransition('waiting_user', 'resolved'));
  assert.ok(!canTransition('pending_approval', 'in_progress'));
});

test('section lock on assignment', () => {
  const ticket = { section_code: 'ERP' };
  assert.ok(canWorkTicket({ role: 'admin', section_code: null }, ticket));
  assert.ok(canWorkTicket({ role: 'agent', section_code: 'ERP' }, ticket));
  assert.ok(!canWorkTicket({ role: 'agent', section_code: 'HD' }, ticket));
  assert.ok(!canWorkTicket({ role: 'staff', section_code: 'ERP' }, ticket));
});

test('ticket numbering pads to 4 digits', () => {
  assert.equal(ticketNumber(7, 2026), 'T-2026-0007');
  assert.equal(ticketNumber(12345, 2026), 'T-2026-12345');
});

test('project codes match the seeded SBAHC-YYYY-NNNN format', () => {
  assert.equal(projectCode(7, 2026), 'SBAHC-2026-0007');
  assert.equal(projectCode(131, 2026), 'SBAHC-2026-0131');
});

test('priority override is limited to triage authority', () => {
  for (const r of ['admin', 'ict_manager', 'section_manager', 'dept_head']) {
    assert.ok(canOverridePriority(r), r);
  }
  for (const r of ['agent', 'staff', 'auditor']) assert.ok(!canOverridePriority(r), r);
});

test('project and team creation is limited to governance roles', () => {
  assert.ok(canCreateProject('admin'));
  assert.ok(canCreateProject('dept_head'));
  assert.ok(!canCreateProject('agent'));
  assert.ok(!canCreateProject('staff'));
  assert.ok(canManageTeams('ict_manager'));
  assert.ok(!canManageTeams('staff'));
});

test('attachment allowlist admits documents and images, never executables', () => {
  assert.ok(isAllowedAttachment('application/pdf'));
  assert.ok(isAllowedAttachment('image/PNG'));   // case-insensitive
  assert.ok(isAllowedAttachment('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'));
  for (const bad of ['application/x-msdownload', 'application/x-sh', 'text/html', 'application/octet-stream', '', null]) {
    assert.ok(!isAllowedAttachment(bad), String(bad));
  }
  assert.equal(MAX_ATTACHMENT_BYTES, 10 * 1024 * 1024);
});

test('uploaded file names cannot traverse directories', () => {
  assert.equal(safeFileName('../../etc/passwd'), '._._etc_passwd');
  assert.ok(!safeFileName('..\\..\\win.ini').includes('\\'));
  assert.equal(safeFileName('Quarterly Report (final).pdf'), 'Quarterly Report (final).pdf');
  assert.equal(safeFileName(''), 'file');
  assert.ok(safeFileName('x'.repeat(400)).length <= 200);
});

test('overdue is computed, and only unworked tasks are parked in backlog', () => {
  const past = '2020-01-01', future = '2999-01-01';
  assert.ok(isTaskOverdue({ due_date: past, col: 'todo' }));
  assert.ok(!isTaskOverdue({ due_date: past, col: 'done' }));   // done is never overdue
  assert.ok(!isTaskOverdue({ due_date: future, col: 'todo' }));
  assert.ok(!isTaskOverdue({ due_date: null, col: 'todo' }));

  assert.ok(shouldParkInBacklog({ due_date: past, col: 'todo' }));
  assert.ok(shouldParkInBacklog({ due_date: past, col: 'backlog' }));
  // never yank work that is actually being done
  for (const col of ['in_progress', 'review', 'done']) {
    assert.ok(!shouldParkInBacklog({ due_date: past, col }), col);
  }
});

test('delay aging buckets match the PMO boundaries', () => {
  assert.equal(delayBucket(0), '0–7');
  assert.equal(delayBucket(7), '0–7');
  assert.equal(delayBucket(8), '8–30');
  assert.equal(delayBucket(30), '8–30');
  assert.equal(delayBucket(31), '31–60');
  assert.equal(delayBucket(60), '31–60');
  assert.equal(delayBucket(61), '61–90');
  assert.equal(delayBucket(90), '61–90');
  assert.equal(delayBucket(91), '90+');
});

test('task estimates: absent means no estimate, zero is a real value', () => {
  // NULL (no estimate given) must stay distinct from an explicit 0.
  for (const empty of [null, undefined, '']) {
    assert.equal(parseEstDays(empty), null);
    assert.equal(parseEstHours(empty), null);
  }
  assert.equal(parseEstDays(0), 0);
  assert.equal(parseEstHours(0), 0);
  assert.equal(parseEstDays('5'), 5);
  assert.equal(parseEstHours('4'), 4);
});

test('task estimates reject out-of-range and non-integer input', () => {
  // Hours are the sub-day remainder, so 24 is a day and out of range.
  assert.equal(parseEstHours(23), 23);
  assert.throws(() => parseEstHours(24), /estHours/);
  assert.throws(() => parseEstHours(-1), /estHours/);
  assert.throws(() => parseEstHours(2.5), /estHours/);
  assert.throws(() => parseEstHours('abc'), /estHours/);
  assert.equal(parseEstDays(3650), 3650);
  assert.throws(() => parseEstDays(3651), /estDays/);
  assert.throws(() => parseEstDays(-1), /estDays/);
});

test('scrypt roundtrip verifies and rejects', async () => {
  const hash = await hashPassword('CorrectHorse!9');
  assert.ok(await verifyPassword('CorrectHorse!9', hash));
  assert.ok(!(await verifyPassword('wrong', hash)));
  assert.ok(!(await verifyPassword('x', null)));
});

test('token hashing is deterministic with pepper, opaque without', () => {
  const t = newToken();
  assert.equal(t.length, 64);
  assert.equal(hashToken(t, 'pep'), hashToken(t, 'pep'));
  assert.notEqual(hashToken(t, 'pep'), hashToken(t, 'other'));
});

test('dependency link authority matches ticket-work authority', () => {
  const ticket = { section_code: 'ERP' };
  assert.ok(canLinkDependency({ role: 'admin', section_code: null }, ticket));
  assert.ok(canLinkDependency({ role: 'agent', section_code: 'ERP' }, ticket));
  assert.ok(!canLinkDependency({ role: 'agent', section_code: 'HD' }, ticket));
  assert.ok(!canLinkDependency({ role: 'staff', section_code: 'ERP' }, ticket));
});

test('waiting statuses are the ones a resolved dependency should reopen', () => {
  assert.ok(isWaitingStatus('on_hold'));
  assert.ok(isWaitingStatus('waiting_user'));
  for (const s of ['new', 'triage', 'in_progress', 'resolved', 'closed', 'pending_approval']) {
    assert.ok(!isWaitingStatus(s), s);
  }
});

test('cross-department claim requires being outside the ticket\'s own section', () => {
  const ticket = { section_code: 'ERP' };
  assert.ok(canClaimCrossDept({ role: 'agent', section_code: 'HD' }, ticket));
  assert.ok(!canClaimCrossDept({ role: 'agent', section_code: 'ERP' }, ticket)); // already owns it
  assert.ok(!canClaimCrossDept({ role: 'admin', section_code: null }, ticket)); // admin uses the approval path directly
  assert.ok(!canClaimCrossDept({ role: 'agent', section_code: null }, ticket)); // no section of their own
});

test('project document access: owner, team member, governance role, or nobody', () => {
  const project = { owner_id: 5 };
  assert.ok(canAccessProjectDocs({ id: 5, role: 'staff' }, project, []));           // owner
  assert.ok(canAccessProjectDocs({ id: 9, role: 'staff' }, project, [9, 10]));       // team member
  for (const role of ['admin', 'ict_manager', 'dept_head', 'section_manager']) {
    assert.ok(canAccessProjectDocs({ id: 99, role }, project, []), role);           // governance roles
  }
  assert.ok(!canAccessProjectDocs({ id: 7, role: 'agent' }, project, []));          // unrelated agent
  assert.ok(!canAccessProjectDocs({ id: 7, role: 'staff' }, project, [9, 10]));     // not on the team
});

test('SLA breach fields fire independently and never after close', () => {
  const now = Date.parse('2026-08-16T12:00:00Z');
  const past = new Date(now - 3600e3).toISOString();
  const future = new Date(now + 3600e3).toISOString();

  assert.deepEqual(breachedSlaFields(
    { status: 'in_progress', first_response_at: null, response_due: past, resolution_due: future }, now), ['response']);
  assert.deepEqual(breachedSlaFields(
    { status: 'in_progress', first_response_at: past, response_due: past, resolution_due: past }, now), ['resolution']);
  assert.deepEqual(breachedSlaFields(
    { status: 'in_progress', first_response_at: null, response_due: past, resolution_due: past }, now).sort(),
    ['resolution', 'response']);
  assert.deepEqual(breachedSlaFields(
    { status: 'resolved', first_response_at: null, response_due: past, resolution_due: past }, now), []);
  assert.deepEqual(breachedSlaFields(
    { status: 'in_progress', first_response_at: null, response_due: future, resolution_due: future }, now), []);
});

test('slaFieldState: on track, at risk, breached, completed, paused', () => {
  const now = Date.parse('2026-08-16T12:00:00Z');
  const created = new Date(now - 4 * 3600e3).toISOString(); // 4h window elapsed
  const due = new Date(now + 6 * 3600e3).toISOString(); // 6h remaining of a 10h window → 60% left, on track
  const dueSoon = new Date(now + 0.5 * 3600e3).toISOString(); // 0.5h remaining of a 4.5h window → <20% left, at risk

  // On track: well over the at-risk threshold.
  assert.equal(slaFieldState(
    { status: 'in_progress', created_at: created, resolution_due: due, sla_paused_ms_total: 0 }, 'resolution', now),
    'on_track');

  // At risk: remaining time is at/under SLA_AT_RISK_PERCENT of the total window.
  assert.equal(slaFieldState(
    { status: 'in_progress', created_at: created, resolution_due: dueSoon, sla_paused_ms_total: 0 }, 'resolution', now),
    'at_risk');
  assert.ok(SLA_AT_RISK_PERCENT > 0 && SLA_AT_RISK_PERCENT < 100);

  // Breached: due date already passed.
  const past = new Date(now - 3600e3).toISOString();
  assert.equal(slaFieldState(
    { status: 'in_progress', created_at: created, resolution_due: past, sla_paused_ms_total: 0 }, 'resolution', now),
    'breached');

  // Completed: response already logged / ticket resolved with the field met.
  assert.equal(slaFieldState(
    { status: 'in_progress', created_at: created, response_due: past, first_response_at: past, sla_paused_ms_total: 0 }, 'response', now),
    'completed');
  assert.equal(slaFieldState(
    { status: 'resolved', created_at: created, resolution_due: past, resolved_at: past, sla_paused_ms_total: 0 }, 'resolution', now),
    'completed');

  // Paused: currently on_hold/waiting_user — sla_paused_at set, overrides
  // everything else regardless of whether the due date has technically passed.
  assert.equal(slaFieldState(
    { status: 'on_hold', created_at: created, resolution_due: past, sla_paused_at: new Date(now).toISOString(), sla_paused_ms_total: 0 }, 'resolution', now),
    'paused');

  // Pause credit: a ticket that already breached its due date, but spent
  // enough accumulated paused time to cover the overrun, is no longer
  // breached once that pause credit is applied.
  const dueJustPast = new Date(now - 1000).toISOString(); // 1s past due
  assert.equal(slaFieldState(
    { status: 'in_progress', created_at: created, resolution_due: dueJustPast, sla_paused_ms_total: 3600e3 }, 'resolution', now),
    'on_track');
});
