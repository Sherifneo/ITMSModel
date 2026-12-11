// Read-only Workforce employee directory API. Backed today by a manually
// imported HR export (see ../workforce-import.js); the eventual D365
// F&O OData sync (../services/d365Workforce.js) will populate the same
// workforce_employees table without any change to this API or its
// consumers. No create/edit/delete-employee routes in this pass — the
// source file (and later D365) is the master input.
//
// Workforce v2 has no manager/reporting-line data, so there is no
// GET /employees/:id/manager or /direct-reports here — removed along
// with the source data they depended on.
//
// This whole router is restricted to a single named account
// (requireWorkforceAccess) — the data includes real employee PII
// (national ID numbers, birth dates), which no role, including plain
// 'admin', sees by default.
import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth, requireWorkforceAccess, httpError } from '../middleware.js';
import { importWorkforce } from '../workforce-import.js';

export const workforceRouter = Router();
workforceRouter.use(requireAuth, requireWorkforceAccess);

const SORT_COLUMNS = { personnel_number: 'personnel_number', name_english: 'name_english', cost_center: 'cost_center' };

workforceRouter.get('/employees', async (req, res, next) => {
  try {
    const { q, department, status, sort } = req.query;
    const page = Math.max(1, Number(req.query.page) || 1);
    const pageSize = [25, 50, 100].includes(Number(req.query.pageSize)) ? Number(req.query.pageSize) : 25;

    const where = [];
    const params = [];
    if (q?.trim()) {
      const like = `%${q.trim()}%`;
      where.push(`(personnel_number LIKE ? OR name_english LIKE ? OR name_arabic LIKE ?
        OR identification_number LIKE ? OR cost_center LIKE ? OR department_code LIKE ? OR department_name LIKE ?)`);
      params.push(like, like, like, like, like, like, like);
    }
    if (department?.trim()) { where.push('department_code = ?'); params.push(department.trim()); }
    if (status?.trim()) { where.push('employee_group = ?'); params.push(status.trim()); }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const orderCol = SORT_COLUMNS[sort] || 'name_english';
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM workforce_employees ${whereSql}`, params);
    const [rows] = await pool.query(
      `SELECT * FROM workforce_employees ${whereSql} ORDER BY ${orderCol} LIMIT ? OFFSET ?`,
      [...params, pageSize, (page - 1) * pageSize]);

    res.json({ employees: rows, total, page, pageSize });
  } catch (e) { next(e); }
});

// Distinct department codes present in the data, for the frontend filter
// dropdown — a small dedicated query rather than deriving from a
// paginated employee list (which would only ever see the current page).
workforceRouter.get('/department-codes', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      "SELECT DISTINCT department_code FROM workforce_employees WHERE department_code IS NOT NULL AND department_code <> '' ORDER BY department_code");
    res.json({ codes: rows.map((r) => r.department_code) });
  } catch (e) { next(e); }
});

workforceRouter.get('/employees/:id', async (req, res, next) => {
  try {
    const [[employee]] = await pool.query('SELECT * FROM workforce_employees WHERE id = ?', [req.params.id]);
    if (!employee) throw httpError(404, 'employee not found');
    res.json({ employee });
  } catch (e) { next(e); }
});

// Current DEMO behavior: re-runs the same local-file import used by
// `node import-workforce.js`. Does NOT contact D365 — that connection
// does not exist yet (see ../services/d365Workforce.js). Response wording
// must never claim a D365 sync happened.
workforceRouter.post('/refresh', async (req, res, next) => {
  try {
    const conn = await pool.getConnection();
    try {
      const result = await importWorkforce(conn, { triggeredBy: req.user.id, source: 'local_file' });
      res.json({ ok: true, rowCount: result.inserted, finishedAt: result.finishedAt });
    } finally {
      conn.release();
    }
  } catch (e) { next(e); }
});
