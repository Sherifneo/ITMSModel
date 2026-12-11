// Rota — staff duty scheduling. Reads open to any authenticated user
// (a staff member can view their own published schedule via My Work);
// writes (allocation, publish, admin config) restricted to roles that
// already manage people/departments elsewhere in this app: admin,
// dept_head, section_manager. No standing "rota supervisor" role —
// whoever is logged in and allocates a duty is just recorded as
// allocated_by on the row itself (see migration 027's comment).
import { Router } from 'express';
import { pool, tx } from '../db.js';
import { requireAuth, requireRole, audit, notify, httpError } from '../middleware.js';
import { recordAttendance, getAttendanceForMonth } from '../services/attendanceProvider.js';
import { scheduledHours, expandPatternDays, rotaEditNeedsApproval } from '../rota-pattern.js';

export const rotaRouter = Router();
rotaRouter.use(requireAuth);

const CAN_MANAGE = ['admin', 'dept_head', 'section_manager'];
const manage = requireRole(...CAN_MANAGE);

// Ensures a draft rota_months row exists for (year, month, deptCode,
// sectionCode), creating one if not — shared by both the pattern-apply
// path and (implicitly, via the same shape) POST /months, so a
// supervisor never has to pre-create every month a pattern happens to
// span before applying it.
async function ensureRotaMonth(conn, { year, month, deptCode, sectionCode, userId }) {
  const [[existing]] = await conn.query(
    'SELECT * FROM rota_months WHERE year = ? AND month = ? AND dept_code = ? AND section_code <=> ?',
    [year, month, deptCode, sectionCode || null]);
  if (existing) return existing;
  const [ins] = await conn.query(
    'INSERT INTO rota_months (year, month, dept_code, section_code, created_by) VALUES (?,?,?,?,?)',
    [year, month, deptCode, sectionCode || null, userId]);
  return { id: ins.insertId, year, month, dept_code: deptCode, section_code: sectionCode || null, status: 'draft' };
}

// DB-touching wrapper around the pure expandPatternDays (rota-pattern.js):
// loads the pattern/weeks/days rows and the config cap, expands per
// employee, and returns the combined result. Used by BOTH preview and
// apply so their logic can never drift apart — apply never trusts a
// client's earlier preview call, it always re-derives this itself.
async function expandPattern(conn, { patternId, personnelNumbers, startDate, cycles }) {
  const [[pattern]] = await conn.query('SELECT * FROM rota_patterns WHERE id = ?', [patternId]);
  if (!pattern) throw httpError(404, 'pattern not found');
  if (!Array.isArray(personnelNumbers) || !personnelNumbers.length) throw httpError(400, 'personnelNumbers required');
  if (!startDate) throw httpError(400, 'startDate required');
  if (!Number.isInteger(cycles) || cycles < 1) throw httpError(400, 'cycles must be a positive integer');

  const [[{ config_value: maxWeeksRaw } = {}]] = await conn.query(
    "SELECT config_value FROM rota_config WHERE config_key = 'max_pattern_application_weeks'");
  const maxWeeks = Number(maxWeeksRaw) || 26;
  const totalWeeks = cycles * pattern.cycle_weeks;
  if (totalWeeks > maxWeeks) {
    throw httpError(400, `pattern application spans ${totalWeeks} weeks, exceeding the configured maximum of ${maxWeeks} weeks`);
  }

  const [weekRows] = await conn.query(
    'SELECT * FROM rota_pattern_weeks WHERE pattern_id = ? ORDER BY week_number', [patternId]);
  if (!weekRows.length) throw httpError(400, 'pattern has no weeks configured');
  const [dayRows] = await conn.query(
    `SELECT d.* FROM rota_pattern_days d JOIN rota_pattern_weeks w ON w.id = d.pattern_week_id WHERE w.pattern_id = ?`,
    [patternId]);

  const daysByWeek = new Map();
  for (const w of weekRows) daysByWeek.set(w.week_number, new Map());
  for (const d of dayRows) {
    const weekRow = weekRows.find((w) => w.id === d.pattern_week_id);
    if (weekRow) daysByWeek.get(weekRow.week_number).set(d.day_of_week, d);
  }

  const generated = [];
  for (const pn of personnelNumbers) {
    const { generated: perEmployee } = expandPatternDays({
      cycleWeeks: pattern.cycle_weeks, daysByWeek, startDate, cycles,
    });
    for (const g of perEmployee) generated.push({ ...g, personnelNumber: pn });
  }
  generated.sort((a, b) => a.startDatetime.localeCompare(b.startDatetime));
  const calculatedEndDate = generated.length ? generated[generated.length - 1].rotaDate : startDate;
  return { pattern, generated, calculatedEndDate };
}

// Checks the given generated rows against already-live scheduled
// assignments — same overlap predicate as POST /assignments/bulk,
// reused verbatim rather than reinvented.
async function findConflicts(conn, generated) {
  const conflicts = [];
  for (const g of generated) {
    const [existing] = await conn.query(
      `SELECT id, duty_type_id, start_datetime, end_datetime FROM rota_assignments
       WHERE status = 'scheduled' AND personnel_number = ? AND start_datetime < ? AND end_datetime > ?`,
      [g.personnelNumber, g.endDatetime, g.startDatetime]);
    if (existing.length) {
      conflicts.push({
        personnelNumber: g.personnelNumber, rotaDate: g.rotaDate,
        newAssignment: { startDatetime: g.startDatetime, endDatetime: g.endDatetime },
        existingAssignment: existing[0],
      });
    }
  }
  return conflicts;
}

// -------------------------------------------------------------------------
// Approval-gated edits to published-month duties (migration 030).
//
// applyAssignmentChange is the single place that actually mutates a
// rota_assignments row for an edit or cancel — called directly for the
// instant-apply path (draft month, or admin) and from approvals.js's
// POST /:id/decide for the approved-after-review path, so the two can
// never drift apart.
export async function applyAssignmentChange(conn, assignment, payload) {
  if (payload.action === 'cancel') {
    await conn.query("UPDATE rota_assignments SET status = 'cancelled' WHERE id = ?", [assignment.id]);
    return;
  }
  const next_ = {
    duty_type_id: payload.dutyTypeId !== undefined ? payload.dutyTypeId : assignment.duty_type_id,
    location_id: payload.locationId !== undefined ? (payload.locationId || null) : assignment.location_id,
    start_datetime: payload.startDatetime || assignment.start_datetime,
    end_datetime: payload.endDatetime || assignment.end_datetime,
    notes: payload.notes !== undefined ? (payload.notes?.trim() || null) : assignment.notes,
  };
  const hours = scheduledHours(next_.start_datetime, next_.end_datetime);
  const rotaDate = String(next_.start_datetime).slice(0, 10);
  const override = assignment.pattern_assignment_id != null ? 1 : assignment.is_manual_override;
  await conn.query(
    `UPDATE rota_assignments SET duty_type_id=?, location_id=?, start_datetime=?, end_datetime=?,
       scheduled_hours=?, rota_date=?, notes=?, is_manual_override=? WHERE id = ?`,
    [next_.duty_type_id, next_.location_id, next_.start_datetime, next_.end_datetime, hours, rotaDate, next_.notes, override, assignment.id]);
}

// Same ict_manager -> dept_head -> section_manager priority lookup already
// used for change_request approvals (backend/src/routes/projects.js) --
// reused rather than reinvented, scoped to the assignment's employee's
// department.
async function resolveRotaEditApprover(conn, deptCode) {
  const [[approver]] = await conn.query(
    "SELECT id FROM users WHERE role IN ('ict_manager','dept_head','section_manager') AND dept_code = ? AND active = 1 ORDER BY FIELD(role,'ict_manager','dept_head','section_manager') LIMIT 1",
    [deptCode]);
  return approver?.id || null;
}

// -------------------------------------------------------------- duty types
rotaRouter.get('/duty-types', async (_req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT * FROM rota_duty_types ORDER BY name_en');
    res.json({ dutyTypes: rows });
  } catch (e) { next(e); }
});

rotaRouter.post('/duty-types', requireRole('admin'), async (req, res, next) => {
  try {
    const { code, nameEn, nameAr, color, defaultStartTime, defaultEndTime } = req.body || {};
    const c = (code || '').trim().toUpperCase();
    const en = (nameEn || '').trim();
    const ar = (nameAr || '').trim();
    if (!c || !en || !ar) throw httpError(400, 'code and name (EN and AR) required');
    try {
      const [ins] = await pool.query(
        'INSERT INTO rota_duty_types (code, name_en, name_ar, color, default_start_time, default_end_time) VALUES (?,?,?,?,?,?)',
        [c, en, ar, color || null, defaultStartTime || null, defaultEndTime || null]);
      await audit(req.user.id, 'rota_duty_type', ins.insertId, 'created', null, { code: c }, req.ip);
      res.status(201).json({ id: ins.insertId });
    } catch (e) {
      if (e.code === 'ER_DUP_ENTRY') throw httpError(409, 'duty type code already in use');
      throw e;
    }
  } catch (e) { next(e); }
});

rotaRouter.put('/duty-types/:id', requireRole('admin'), async (req, res, next) => {
  try {
    const [[dt]] = await pool.query('SELECT * FROM rota_duty_types WHERE id = ?', [req.params.id]);
    if (!dt) throw httpError(404, 'duty type not found');
    const { nameEn, nameAr, color, defaultStartTime, defaultEndTime, active } = req.body || {};
    const next_ = {
      name_en: nameEn !== undefined ? (nameEn?.trim() || dt.name_en) : dt.name_en,
      name_ar: nameAr !== undefined ? (nameAr?.trim() || dt.name_ar) : dt.name_ar,
      color: color !== undefined ? (color || null) : dt.color,
      default_start_time: defaultStartTime !== undefined ? (defaultStartTime || null) : dt.default_start_time,
      default_end_time: defaultEndTime !== undefined ? (defaultEndTime || null) : dt.default_end_time,
      active: active !== undefined ? (active ? 1 : 0) : dt.active,
    };
    await pool.query(
      'UPDATE rota_duty_types SET name_en=?, name_ar=?, color=?, default_start_time=?, default_end_time=?, active=? WHERE id = ?',
      [next_.name_en, next_.name_ar, next_.color, next_.default_start_time, next_.default_end_time, next_.active, dt.id]);
    await audit(req.user.id, 'rota_duty_type', dt.id, 'updated', { active: dt.active }, { active: next_.active }, req.ip);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// ---------------------------------------------------------------- locations
rotaRouter.get('/locations', async (_req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT * FROM rota_locations ORDER BY name_en');
    res.json({ locations: rows });
  } catch (e) { next(e); }
});

rotaRouter.post('/locations', requireRole('admin'), async (req, res, next) => {
  try {
    const { nameEn, nameAr, deptCode } = req.body || {};
    const en = (nameEn || '').trim();
    const ar = (nameAr || '').trim();
    if (!en || !ar) throw httpError(400, 'name (EN and AR) required');
    const [ins] = await pool.query(
      'INSERT INTO rota_locations (name_en, name_ar, dept_code) VALUES (?,?,?)', [en, ar, deptCode || null]);
    await audit(req.user.id, 'rota_location', ins.insertId, 'created', null, { nameEn: en }, req.ip);
    res.status(201).json({ id: ins.insertId });
  } catch (e) { next(e); }
});

rotaRouter.put('/locations/:id', requireRole('admin'), async (req, res, next) => {
  try {
    const [[loc]] = await pool.query('SELECT * FROM rota_locations WHERE id = ?', [req.params.id]);
    if (!loc) throw httpError(404, 'location not found');
    const { nameEn, nameAr, deptCode, active } = req.body || {};
    const next_ = {
      name_en: nameEn !== undefined ? (nameEn?.trim() || loc.name_en) : loc.name_en,
      name_ar: nameAr !== undefined ? (nameAr?.trim() || loc.name_ar) : loc.name_ar,
      dept_code: deptCode !== undefined ? (deptCode || null) : loc.dept_code,
      active: active !== undefined ? (active ? 1 : 0) : loc.active,
    };
    await pool.query('UPDATE rota_locations SET name_en=?, name_ar=?, dept_code=?, active=? WHERE id = ?',
      [next_.name_en, next_.name_ar, next_.dept_code, next_.active, loc.id]);
    await audit(req.user.id, 'rota_location', loc.id, 'updated', { active: loc.active }, { active: next_.active }, req.ip);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// -------------------------------------------------------------- patterns
// Reusable named rotation templates, built once (admin-only) and applied
// to employees repeatedly. Day-level: each weekday within each week of
// the cycle can carry its own duty type/location/time, or be OFF — a
// hospital rota rarely repeats the same shift on every day of a week.
rotaRouter.get('/patterns', async (_req, res, next) => {
  try {
    const [patterns] = await pool.query('SELECT * FROM rota_patterns ORDER BY name_en');
    if (!patterns.length) return res.json({ patterns: [] });
    const ids = patterns.map((p) => p.id);
    const [weeks] = await pool.query(
      'SELECT * FROM rota_pattern_weeks WHERE pattern_id IN (?) ORDER BY week_number', [ids]);
    const [days] = await pool.query(
      `SELECT d.* FROM rota_pattern_days d JOIN rota_pattern_weeks w ON w.id = d.pattern_week_id
       WHERE w.pattern_id IN (?) ORDER BY d.day_of_week`, [ids]);
    const daysByWeek = new Map();
    for (const d of days) {
      if (!daysByWeek.has(d.pattern_week_id)) daysByWeek.set(d.pattern_week_id, []);
      daysByWeek.get(d.pattern_week_id).push(d);
    }
    const weeksByPattern = new Map();
    for (const w of weeks) {
      if (!weeksByPattern.has(w.pattern_id)) weeksByPattern.set(w.pattern_id, []);
      weeksByPattern.get(w.pattern_id).push({ ...w, days: daysByWeek.get(w.id) || [] });
    }
    res.json({ patterns: patterns.map((p) => ({ ...p, weeks: weeksByPattern.get(p.id) || [] })) });
  } catch (e) { next(e); }
});

async function savePatternWeeks(conn, patternId, weeks) {
  await conn.query(
    'DELETE FROM rota_pattern_days WHERE pattern_week_id IN (SELECT id FROM rota_pattern_weeks WHERE pattern_id = ?)',
    [patternId]);
  await conn.query('DELETE FROM rota_pattern_weeks WHERE pattern_id = ?', [patternId]);
  for (const week of weeks || []) {
    const [insWeek] = await conn.query(
      'INSERT INTO rota_pattern_weeks (pattern_id, week_number) VALUES (?,?)', [patternId, week.weekNumber]);
    for (const day of week.days || []) {
      const isOff = !!day.isOff;
      await conn.query(
        `INSERT INTO rota_pattern_days (pattern_week_id, day_of_week, duty_type_id, location_id, start_time, end_time, is_off, notes)
         VALUES (?,?,?,?,?,?,?,?)`,
        [insWeek.insertId, day.dayOfWeek, isOff ? null : day.dutyTypeId, isOff ? null : (day.locationId || null),
          isOff ? null : day.startTime, isOff ? null : day.endTime, isOff ? 1 : 0, day.notes?.trim() || null]);
    }
  }
}

rotaRouter.post('/patterns', requireRole('admin'), async (req, res, next) => {
  try {
    const { nameEn, nameAr, deptCode, cycleWeeks, weeks } = req.body || {};
    const en = (nameEn || '').trim();
    const ar = (nameAr || '').trim();
    if (!en || !ar) throw httpError(400, 'name (EN and AR) required');
    if (!Number.isInteger(cycleWeeks) || cycleWeeks < 1) throw httpError(400, 'cycleWeeks must be a positive integer');

    const id = await tx(async (conn) => {
      const [ins] = await conn.query(
        'INSERT INTO rota_patterns (name_en, name_ar, dept_code, cycle_weeks, created_by) VALUES (?,?,?,?,?)',
        [en, ar, deptCode || null, cycleWeeks, req.user.id]);
      await savePatternWeeks(conn, ins.insertId, weeks);
      return ins.insertId;
    });
    await audit(req.user.id, 'rota_pattern', id, 'created', null, { nameEn: en, cycleWeeks }, req.ip);
    res.status(201).json({ id });
  } catch (e) { next(e); }
});

rotaRouter.put('/patterns/:id', requireRole('admin'), async (req, res, next) => {
  try {
    const [[pattern]] = await pool.query('SELECT * FROM rota_patterns WHERE id = ?', [req.params.id]);
    if (!pattern) throw httpError(404, 'pattern not found');
    const { nameEn, nameAr, deptCode, cycleWeeks, weeks, active } = req.body || {};
    const next_ = {
      name_en: nameEn !== undefined ? (nameEn?.trim() || pattern.name_en) : pattern.name_en,
      name_ar: nameAr !== undefined ? (nameAr?.trim() || pattern.name_ar) : pattern.name_ar,
      dept_code: deptCode !== undefined ? (deptCode || null) : pattern.dept_code,
      cycle_weeks: Number.isInteger(cycleWeeks) && cycleWeeks > 0 ? cycleWeeks : pattern.cycle_weeks,
      active: active !== undefined ? (active ? 1 : 0) : pattern.active,
    };
    await tx(async (conn) => {
      await conn.query(
        'UPDATE rota_patterns SET name_en=?, name_ar=?, dept_code=?, cycle_weeks=?, active=? WHERE id = ?',
        [next_.name_en, next_.name_ar, next_.dept_code, next_.cycle_weeks, next_.active, pattern.id]);
      if (weeks !== undefined) await savePatternWeeks(conn, pattern.id, weeks);
    });
    await audit(req.user.id, 'rota_pattern', pattern.id, 'updated', { active: pattern.active }, { active: next_.active }, req.ip);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// Read-only: runs the expansion engine and reports what WOULD be
// generated + any conflicts, without writing to the database. The
// frontend calls this before enabling "Apply".
rotaRouter.post('/patterns/:id/preview', async (req, res, next) => {
  try {
    const { personnelNumbers, startDate, cycles } = req.body || {};
    const conn = await pool.getConnection();
    try {
      const { pattern, generated, calculatedEndDate } = await expandPattern(conn, {
        patternId: req.params.id, personnelNumbers, startDate, cycles: Number(cycles),
      });
      const conflicts = await findConflicts(conn, generated);
      res.json({
        pattern, employeeCount: (personnelNumbers || []).length, calculatedEndDate,
        generatedDutyCount: generated.length, conflicts, warnings: [],
        estimatedHours: Math.round(generated.reduce((sum, g) => sum + g.hours, 0) * 100) / 100,
        sampleDays: generated.slice(0, 10),
      });
    } finally { conn.release(); }
  } catch (e) { next(e); }
});

// Re-derives the same expansion + conflict check server-side (never
// trusts an earlier preview call) and, if clean, writes everything in
// one transaction: all-or-nothing across every selected employee.
rotaRouter.post('/patterns/:id/apply', manage, async (req, res, next) => {
  try {
    const { personnelNumbers, startDate, cycles } = req.body || {};
    const [[pattern]] = await pool.query('SELECT * FROM rota_patterns WHERE id = ?', [req.params.id]);
    if (!pattern) throw httpError(404, 'pattern not found');

    const result = await tx(async (conn) => {
      const { generated } = await expandPattern(conn, {
        patternId: req.params.id, personnelNumbers, startDate, cycles: Number(cycles),
      });
      const conflicts = await findConflicts(conn, generated);
      if (conflicts.length) {
        const err = httpError(409, 'pattern cannot be applied: conflicting duties exist');
        err.conflicts = conflicts;
        throw err;
      }

      const monthCache = new Map();
      const patternAssignmentIds = new Map();
      const assignmentIds = [];
      for (const pn of personnelNumbers) {
        const [ins] = await conn.query(
          'INSERT INTO rota_pattern_assignments (pattern_id, personnel_number, start_date, cycles, allocated_by) VALUES (?,?,?,?,?)',
          [pattern.id, pn, startDate, cycles, req.user.id]);
        patternAssignmentIds.set(pn, ins.insertId);
      }
      for (const g of generated) {
        const monthKey = `${g.year}-${g.month}-${pattern.dept_code || ''}`;
        let month = monthCache.get(monthKey);
        if (!month) {
          month = await ensureRotaMonth(conn, {
            year: g.year, month: g.month, deptCode: pattern.dept_code, sectionCode: null, userId: req.user.id,
          });
          monthCache.set(monthKey, month);
        }
        const [ins] = await conn.query(
          `INSERT INTO rota_assignments (rota_month_id, personnel_number, duty_type_id, location_id,
             start_datetime, end_datetime, scheduled_hours, rota_date, allocated_by, pattern_assignment_id)
           VALUES (?,?,?,?,?,?,?,?,?,?)`,
          [month.id, g.personnelNumber, g.dutyTypeId, g.locationId, g.startDatetime, g.endDatetime,
            g.hours, g.rotaDate, req.user.id, patternAssignmentIds.get(g.personnelNumber)]);
        assignmentIds.push(ins.insertId);
      }
      return { patternAssignmentIds: [...patternAssignmentIds.values()], generatedCount: assignmentIds.length };
    });

    await audit(req.user.id, 'rota_pattern_assignment', result.patternAssignmentIds.join(','), 'created',
      null, { count: result.patternAssignmentIds.length, patternId: pattern.id, generated: result.generatedCount }, req.ip);
    res.status(201).json(result);
  } catch (e) {
    if (e.conflicts) return res.status(409).json({ error: e.message, conflicts: e.conflicts });
    next(e);
  }
});

// Cancelling a pattern run cancels its generated SCHEDULED duties, but
// leaves manually-overridden duties alone by default — a supervisor's
// deliberate one-off fix shouldn't silently revert just because the
// pattern run it came from was cancelled. cancelOverrides:true opts in.
rotaRouter.delete('/pattern-assignments/:id', manage, async (req, res, next) => {
  try {
    const [[pa]] = await pool.query('SELECT * FROM rota_pattern_assignments WHERE id = ?', [req.params.id]);
    if (!pa) throw httpError(404, 'pattern assignment not found');
    const cancelOverrides = !!(req.body && req.body.cancelOverrides);

    const [linked] = await pool.query(
      "SELECT id, is_manual_override FROM rota_assignments WHERE pattern_assignment_id = ? AND status = 'scheduled'",
      [pa.id]);
    const overrides = linked.filter((a) => a.is_manual_override);
    const toCancel = cancelOverrides ? linked : linked.filter((a) => !a.is_manual_override);

    if (!cancelOverrides && overrides.length) {
      return res.json({
        ok: false, needsConfirmation: true,
        generatedCount: linked.length, manualOverrideCount: overrides.length,
      });
    }

    await tx(async (conn) => {
      await conn.query("UPDATE rota_pattern_assignments SET status = 'cancelled' WHERE id = ?", [pa.id]);
      if (toCancel.length) {
        await conn.query(
          `UPDATE rota_assignments SET status = 'cancelled' WHERE id IN (?)`, [toCancel.map((a) => a.id)]);
      }
    });
    await audit(req.user.id, 'rota_pattern_assignment', pa.id, 'cancelled',
      { status: pa.status }, { status: 'cancelled', cancelledDuties: toCancel.length }, req.ip);
    res.json({ ok: true, cancelledCount: toCancel.length });
  } catch (e) { next(e); }
});

// -------------------------------------------------------------------------
// Month-scoped bulk load: employees + assignments + duty types + locations
// for the selected dept(/section)/month in a small, fixed number of
// queries — never one call per grid cell.
rotaRouter.get('/months/:year/:month', async (req, res, next) => {
  try {
    const { year, month } = req.params;
    const { deptCode, sectionCode } = req.query;
    if (!deptCode) throw httpError(400, 'deptCode required');

    const [[rotaMonth]] = await pool.query(
      'SELECT * FROM rota_months WHERE year = ? AND month = ? AND dept_code = ? AND section_code <=> ?',
      [year, month, deptCode, sectionCode || null]);

    const [employees] = await pool.query(
      'SELECT personnel_number, name_english, name_arabic, department_code, department_name FROM workforce_employees WHERE department_code = ? ORDER BY name_english',
      [deptCode]);
    const [dutyTypes] = await pool.query('SELECT * FROM rota_duty_types WHERE active = 1 ORDER BY name_en');
    const [locations] = await pool.query('SELECT * FROM rota_locations WHERE active = 1 ORDER BY name_en');

    let assignments = [];
    if (rotaMonth) {
      // LEFT JOIN so the covered employee's name resolves here too (not
      // just in GET /coverage) -- DutyDetailModal and the grid tooltip
      // otherwise only had the raw covers_personnel_number to show.
      [assignments] = await pool.query(
        `SELECT a.*, covered_emp.name_english AS covers_name_en, covered_emp.name_arabic AS covers_name_ar
         FROM rota_assignments a
         LEFT JOIN workforce_employees covered_emp ON covered_emp.personnel_number = a.covers_personnel_number
         WHERE a.rota_month_id = ? AND a.status = 'scheduled' ORDER BY a.rota_date, a.personnel_number`,
        [rotaMonth.id]);
    }

    res.json({
      rotaMonth: rotaMonth || null, employees, dutyTypes, locations, assignments,
    });
  } catch (e) { next(e); }
});

rotaRouter.post('/months', manage, async (req, res, next) => {
  try {
    const { year, month, deptCode, sectionCode } = req.body || {};
    if (!year || !month || !deptCode) throw httpError(400, 'year, month, deptCode required');
    try {
      const [ins] = await pool.query(
        'INSERT INTO rota_months (year, month, dept_code, section_code, created_by) VALUES (?,?,?,?,?)',
        [year, month, deptCode, sectionCode || null, req.user.id]);
      await audit(req.user.id, 'rota_month', ins.insertId, 'created', null, { year, month, deptCode }, req.ip);
      res.status(201).json({ id: ins.insertId });
    } catch (e) {
      if (e.code === 'ER_DUP_ENTRY') throw httpError(409, 'a rota month already exists for this scope');
      throw e;
    }
  } catch (e) { next(e); }
});

rotaRouter.post('/months/:id/publish', manage, async (req, res, next) => {
  try {
    const [[rm]] = await pool.query('SELECT * FROM rota_months WHERE id = ?', [req.params.id]);
    if (!rm) throw httpError(404, 'rota month not found');
    await pool.query("UPDATE rota_months SET status = 'published', published_at = NOW() WHERE id = ?", [rm.id]);
    await audit(req.user.id, 'rota_month', rm.id, 'published', { status: rm.status }, { status: 'published' }, req.ip);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

// Copies every scheduled assignment from the most recent prior month in
// the same scope, shifting dates by the calendar gap between the two
// months — a starting point for the new month's grid, not a publish.
rotaRouter.post('/months/:id/copy-previous', manage, async (req, res, next) => {
  try {
    const [[rm]] = await pool.query('SELECT * FROM rota_months WHERE id = ?', [req.params.id]);
    if (!rm) throw httpError(404, 'rota month not found');

    const [[prev]] = await pool.query(
      `SELECT * FROM rota_months WHERE dept_code = ? AND section_code <=> ? AND (year < ? OR (year = ? AND month < ?))
       ORDER BY year DESC, month DESC LIMIT 1`,
      [rm.dept_code, rm.section_code, rm.year, rm.year, rm.month]);
    if (!prev) throw httpError(400, 'no previous month found to copy from');

    const [prevAssignments] = await pool.query(
      "SELECT * FROM rota_assignments WHERE rota_month_id = ? AND status = 'scheduled'", [prev.id]);

    const dayShift = Math.round(
      (Date.UTC(rm.year, rm.month - 1, 1) - Date.UTC(prev.year, prev.month - 1, 1)) / 86400000);

    const result = await tx(async (conn) => {
      let count = 0;
      for (const a of prevAssignments) {
        const start = new Date(a.start_datetime); start.setUTCDate(start.getUTCDate() + dayShift);
        const end = new Date(a.end_datetime); end.setUTCDate(end.getUTCDate() + dayShift);
        await conn.query(
          `INSERT INTO rota_assignments (rota_month_id, personnel_number, duty_type_id, location_id,
             start_datetime, end_datetime, scheduled_hours, rota_date, allocated_by, notes)
           VALUES (?,?,?,?,?,?,?,?,?,?)`,
          [rm.id, a.personnel_number, a.duty_type_id, a.location_id,
            start, end, a.scheduled_hours, start.toISOString().slice(0, 10), req.user.id, a.notes]);
        count += 1;
      }
      return count;
    });
    res.json({ ok: true, copied: result });
  } catch (e) { next(e); }
});

// ------------------------------------------------------------- assignments
// Bulk allocation: N employees × one duty × one date × one location in a
// single request, rather than one POST per cell.
const COVERAGE_REASON_TYPES = ['ANNUAL_LEAVE', 'SICK_LEAVE', 'TRAINING', 'SECONDMENT', 'OFF_DUTY', 'TEMPORARY_REASSIGNMENT', 'OTHER'];

rotaRouter.post('/assignments/bulk', manage, async (req, res, next) => {
  try {
    const {
      rotaMonthId, personnelNumbers, dutyTypeId, locationId, startDatetime, endDatetime, notes,
      isCoverage, coversPersonnelNumber, coverageReasonType, coverageReason, coverageNotes,
    } = req.body || {};
    if (!rotaMonthId || !Array.isArray(personnelNumbers) || !personnelNumbers.length || !dutyTypeId || !startDatetime || !endDatetime) {
      throw httpError(400, 'rotaMonthId, personnelNumbers, dutyTypeId, startDatetime, endDatetime required');
    }
    if (new Date(endDatetime) <= new Date(startDatetime)) throw httpError(400, 'endDatetime must be after startDatetime');

    const [[rm]] = await pool.query('SELECT * FROM rota_months WHERE id = ?', [rotaMonthId]);
    if (!rm) throw httpError(400, 'rota month not found');

    let coverageFields = { is_coverage: 0, covers: null, reasonType: null, reason: null, cNotes: null };
    if (isCoverage) {
      if (!coversPersonnelNumber) throw httpError(400, 'coversPersonnelNumber required when isCoverage is set');
      const [[covered]] = await pool.query('SELECT personnel_number FROM workforce_employees WHERE personnel_number = ?', [coversPersonnelNumber]);
      if (!covered) throw httpError(400, 'covered employee not found');
      if (coverageReasonType && !COVERAGE_REASON_TYPES.includes(coverageReasonType)) throw httpError(400, 'invalid coverageReasonType');
      coverageFields = {
        is_coverage: 1, covers: coversPersonnelNumber, reasonType: coverageReasonType || null,
        reason: coverageReason?.trim() || null, cNotes: coverageNotes?.trim() || null,
      };
    }

    // Overlap check: an employee cannot hold two scheduled duties whose
    // spans intersect, anywhere in the system (not just this month).
    const [overlaps] = await pool.query(
      `SELECT personnel_number FROM rota_assignments
       WHERE status = 'scheduled' AND personnel_number IN (?)
         AND start_datetime < ? AND end_datetime > ?`,
      [personnelNumbers, endDatetime, startDatetime]);
    if (overlaps.length) {
      throw httpError(409, `overlapping duty already exists for: ${[...new Set(overlaps.map((o) => o.personnel_number))].join(', ')}`);
    }

    const hours = scheduledHours(startDatetime, endDatetime);
    const rotaDate = startDatetime.slice(0, 10);
    const ids = await tx(async (conn) => {
      const out = [];
      for (const pn of personnelNumbers) {
        const [ins] = await conn.query(
          `INSERT INTO rota_assignments (rota_month_id, personnel_number, duty_type_id, location_id,
             start_datetime, end_datetime, scheduled_hours, rota_date, allocated_by, notes,
             is_coverage, covers_personnel_number, coverage_reason_type, coverage_reason, coverage_notes)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          [rotaMonthId, pn, dutyTypeId, locationId || null, startDatetime, endDatetime, hours, rotaDate, req.user.id, notes?.trim() || null,
            coverageFields.is_coverage, coverageFields.covers, coverageFields.reasonType, coverageFields.reason, coverageFields.cNotes]);
        out.push(ins.insertId);
      }
      return out;
    });
    await audit(req.user.id, 'rota_assignment', ids.join(','), 'created', null, { count: ids.length, dutyTypeId, isCoverage: !!isCoverage }, req.ip);
    res.status(201).json({ ids });
  } catch (e) { next(e); }
});

// Loads the assignment plus its month's publish status, in one place so
// both PUT and DELETE gate identically.
async function loadAssignmentWithMonthStatus(id) {
  const [[a]] = await pool.query(
    `SELECT ra.*, rm.status AS month_status FROM rota_assignments ra
     LEFT JOIN rota_months rm ON rm.id = ra.rota_month_id WHERE ra.id = ?`, [id]);
  return a;
}

// A published-month edit/cancel by a non-admin manage-role user goes
// through one-click approval instead of applying immediately -- draft
// months and admin stay instant, matching this app's existing convention
// that admin bypasses most role/workflow gates elsewhere.
async function submitOrApply(req, a, payload) {
  const needsApproval = rotaEditNeedsApproval(a.month_status, req.user.role);
  if (!needsApproval) {
    await tx(async (conn) => { await applyAssignmentChange(conn, a, payload); });
    await audit(req.user.id, 'rota_assignment', a.id, payload.action === 'cancel' ? 'cancelled' : 'updated',
      { status: a.status }, payload, req.ip);
    return { ok: true, pendingApproval: false };
  }

  const approvalId = await tx(async (conn) => {
    const [[emp]] = await conn.query(
      'SELECT department_code FROM workforce_employees WHERE personnel_number = ?', [a.personnel_number]);
    const approverId = emp?.department_code ? await resolveRotaEditApprover(conn, emp.department_code) : null;
    const [ins] = await conn.query(
      'INSERT INTO approvals (kind, entity_id, requested_by, approver_id, payload) VALUES (\'rota_edit\', ?, ?, ?, ?)',
      [a.id, req.user.id, approverId, JSON.stringify(payload)]);
    if (approverId) await notify(approverId, `Rota edit needs approval (duty #${a.id})`, `تعديل مناوبة يحتاج موافقة (#${a.id})`);
    return ins.insertId;
  });
  await audit(req.user.id, 'rota_assignment', a.id, 'edit_submitted_for_approval', null, { approvalId, payload }, req.ip);
  return { ok: true, pendingApproval: true, approvalId };
}

rotaRouter.delete('/assignments/:id', manage, async (req, res, next) => {
  try {
    const a = await loadAssignmentWithMonthStatus(req.params.id);
    if (!a) throw httpError(404, 'assignment not found');
    const result = await submitOrApply(req, a, { action: 'cancel' });
    res.json(result);
  } catch (e) { next(e); }
});

// Direct edit of a single generated duty. If it was pattern-generated,
// this flags is_manual_override=1 so a later pattern-cancellation leaves
// it alone by default (see DELETE /pattern-assignments/:id). On a
// published month (non-admin), this submits for approval instead of
// applying — see submitOrApply above.
rotaRouter.put('/assignments/:id', manage, async (req, res, next) => {
  try {
    const a = await loadAssignmentWithMonthStatus(req.params.id);
    if (!a) throw httpError(404, 'assignment not found');
    const { dutyTypeId, locationId, startDatetime, endDatetime, notes } = req.body || {};
    const nextStart = startDatetime || a.start_datetime;
    const nextEnd = endDatetime || a.end_datetime;
    if (new Date(nextEnd) <= new Date(nextStart)) throw httpError(400, 'endDatetime must be after startDatetime');

    const [overlaps] = await pool.query(
      `SELECT id FROM rota_assignments WHERE status = 'scheduled' AND personnel_number = ? AND id <> ?
         AND start_datetime < ? AND end_datetime > ?`,
      [a.personnel_number, a.id, nextEnd, nextStart]);
    if (overlaps.length) throw httpError(409, 'overlapping duty already exists for this employee');

    const result = await submitOrApply(req, a, {
      action: 'edit', dutyTypeId, locationId, startDatetime, endDatetime, notes,
    });
    res.json(result);
  } catch (e) { next(e); }
});

// "Who is covering for whom" — one query, no N+1.
rotaRouter.get('/coverage', async (req, res, next) => {
  try {
    const { deptCode, from, to } = req.query;
    const where = ["a.is_coverage = 1"];
    const params = [];
    if (deptCode) { where.push('cover_emp.department_code = ?'); params.push(deptCode); }
    if (from) { where.push('a.rota_date >= ?'); params.push(from); }
    if (to) { where.push('a.rota_date <= ?'); params.push(to); }

    const [rows] = await pool.query(
      `SELECT a.id, a.rota_date, a.start_datetime, a.end_datetime, a.coverage_reason_type, a.coverage_reason, a.coverage_notes,
              a.personnel_number AS covering_personnel_number, cover_emp.name_english AS covering_name_en, cover_emp.name_arabic AS covering_name_ar,
              a.covers_personnel_number, covered_emp.name_english AS covered_name_en, covered_emp.name_arabic AS covered_name_ar,
              dt.name_en AS duty_type_name_en, dt.name_ar AS duty_type_name_ar, dt.color
       FROM rota_assignments a
       JOIN workforce_employees cover_emp ON cover_emp.personnel_number = a.personnel_number
       LEFT JOIN workforce_employees covered_emp ON covered_emp.personnel_number = a.covers_personnel_number
       JOIN rota_duty_types dt ON dt.id = a.duty_type_id
       WHERE ${where.join(' AND ')} ORDER BY a.rota_date DESC`, params);
    res.json({ coverage: rows });
  } catch (e) { next(e); }
});

// Flat duty report over an arbitrary date range (not just one calendar
// month) — powers both the Rota Report table and the BI Dashboard's
// charts. One query with joins, no N+1; deptCode/from/to all optional
// (deptCode required in practice by the frontend, but not enforced here
// since a cross-department pull is a legitimate admin use case).
rotaRouter.get('/report', async (req, res, next) => {
  try {
    const { deptCode, from, to } = req.query;
    const where = [];
    const params = [];
    if (deptCode) { where.push('emp.department_code = ?'); params.push(deptCode); }
    if (from) { where.push('a.rota_date >= ?'); params.push(from); }
    if (to) { where.push('a.rota_date <= ?'); params.push(to); }
    where.push("a.status = 'scheduled'");

    const [rows] = await pool.query(
      `SELECT a.id, a.personnel_number, emp.name_english, emp.name_arabic, emp.department_code,
              a.duty_type_id, dt.name_en AS duty_type_name_en, dt.name_ar AS duty_type_name_ar, dt.color AS duty_type_color,
              a.location_id, loc.name_en AS location_name_en, loc.name_ar AS location_name_ar,
              a.rota_date, a.start_datetime, a.end_datetime, a.scheduled_hours, a.is_coverage, a.coverage_reason_type
       FROM rota_assignments a
       JOIN workforce_employees emp ON emp.personnel_number = a.personnel_number
       JOIN rota_duty_types dt ON dt.id = a.duty_type_id
       LEFT JOIN rota_locations loc ON loc.id = a.location_id
       WHERE ${where.join(' AND ')} ORDER BY a.rota_date, emp.name_english`, params);
    res.json({ rows });
  } catch (e) { next(e); }
});

// Validation: overlap + missing-duty coverage check for a month scope.
// Configurable rest-hours rule (default 8h between duties) rather than
// hardcoded HR policy — passed as a query param, not stored, so callers
// can experiment without an admin config surface in this pass.
rotaRouter.get('/months/:id/validate', async (req, res, next) => {
  try {
    const [[rm]] = await pool.query('SELECT * FROM rota_months WHERE id = ?', [req.params.id]);
    if (!rm) throw httpError(404, 'rota month not found');
    const restHours = Number(req.query.restHours) || 8;

    const [rows] = await pool.query(
      `SELECT * FROM rota_assignments WHERE rota_month_id = ? AND status = 'scheduled' ORDER BY personnel_number, start_datetime`,
      [rm.id]);

    const byEmployee = new Map();
    for (const a of rows) {
      if (!byEmployee.has(a.personnel_number)) byEmployee.set(a.personnel_number, []);
      byEmployee.get(a.personnel_number).push(a);
    }
    const restViolations = [];
    for (const [pn, list] of byEmployee) {
      for (let i = 1; i < list.length; i++) {
        const gapHours = (new Date(list[i].start_datetime) - new Date(list[i - 1].end_datetime)) / 3600000;
        if (gapHours < restHours) {
          restViolations.push({ personnelNumber: pn, firstAssignmentId: list[i - 1].id, secondAssignmentId: list[i].id, gapHours });
        }
      }
    }

    res.json({ restHours, restViolations, totalAssignments: rows.length });
  } catch (e) { next(e); }
});

// -------------------------------------------------------------- attendance
rotaRouter.post('/attendance', manage, async (req, res, next) => {
  try {
    const { personnelNumber, rotaAssignmentId, checkIn, checkOut } = req.body || {};
    if (!personnelNumber) throw httpError(400, 'personnelNumber required');
    const result = await recordAttendance(null, { personnelNumber, rotaAssignmentId, checkIn, checkOut });
    await audit(req.user.id, 'rota_attendance', result.id, 'created', null, { personnelNumber }, req.ip);
    res.status(201).json(result);
  } catch (e) { next(e); }
});

// Reconciliation: scheduled vs. actual, per employee, for a month.
rotaRouter.get('/months/:id/reconciliation', async (req, res, next) => {
  try {
    const [[rm]] = await pool.query('SELECT * FROM rota_months WHERE id = ?', [req.params.id]);
    if (!rm) throw httpError(404, 'rota month not found');
    const attendance = await getAttendanceForMonth(rm.id);
    const [assignments] = await pool.query(
      "SELECT * FROM rota_assignments WHERE rota_month_id = ? AND status = 'scheduled'", [rm.id]);

    const attByAssignment = new Map(attendance.map((a) => [a.rota_assignment_id, a]));
    const rows = assignments.map((a) => {
      const att = attByAssignment.get(a.id);
      const actualHours = att?.actual_hours ?? null;
      return {
        assignmentId: a.id, personnelNumber: a.personnel_number, rotaDate: a.rota_date,
        scheduledHours: Number(a.scheduled_hours), actualHours: actualHours == null ? null : Number(actualHours),
        variance: actualHours == null ? null : Math.round((actualHours - Number(a.scheduled_hours)) * 100) / 100,
        status: actualHours == null ? 'no_attendance' : 'reconciled',
      };
    });
    res.json({ rows });
  } catch (e) { next(e); }
});

// -------------------------------------------------------------------- mine
// "My Rota": the logged-in user's own published, upcoming assignments —
// resolved via their personnel_number in workforce_employees, if any
// (staff without a workforce row simply get an empty list).
rotaRouter.get('/mine', async (req, res, next) => {
  try {
    if (!req.user.personnel_number) return res.json({ assignments: [] });
    const [rows] = await pool.query(
      `SELECT a.*, dt.name_en AS duty_type_name_en, dt.name_ar AS duty_type_name_ar, dt.color
       FROM rota_assignments a
       JOIN rota_months rm ON rm.id = a.rota_month_id
       JOIN rota_duty_types dt ON dt.id = a.duty_type_id
       WHERE a.personnel_number = ? AND a.status = 'scheduled' AND rm.status = 'published' AND a.start_datetime >= NOW()
       ORDER BY a.start_datetime LIMIT 30`,
      [req.user.personnel_number]);
    res.json({ assignments: rows });
  } catch (e) { next(e); }
});
