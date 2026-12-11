// Admin-managed roster of users who receive automatic overdue-project
// escalation notifications. Deliberately flat — not department-scoped,
// not project-specific, not the same thing as `teams`/`team_members`
// (a project's delivery team). Reads open to any authenticated user
// (same convention as catalog.js); writes admin-only.
import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth, requireRole, audit, httpError } from '../middleware.js';

export const escalationTeamRouter = Router();
escalationTeamRouter.use(requireAuth);

escalationTeamRouter.get('/escalation-team', async (_req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT u.id, u.name_en, u.name_ar, u.email, u.dept_code, u.role, m.added_by, m.added_at
       FROM escalation_team_members m JOIN users u ON u.id = m.user_id
       ORDER BY u.name_en`);
    res.json({ members: rows });
  } catch (e) { next(e); }
});

escalationTeamRouter.post('/escalation-team', requireRole('admin'), async (req, res, next) => {
  try {
    const { userId } = req.body || {};
    const [[u]] = await pool.query('SELECT id, name_en, name_ar FROM users WHERE id = ? AND active = 1', [userId]);
    if (!u) throw httpError(400, 'user not found or inactive');

    const [ins] = await pool.query(
      'INSERT IGNORE INTO escalation_team_members (user_id, added_by) VALUES (?,?)', [u.id, req.user.id]);
    if (ins.affectedRows) {
      await audit(req.user.id, 'escalation_team', u.id, 'added', null, { user_id: u.id }, req.ip);
    }
    res.status(201).json({ ok: true });
  } catch (e) { next(e); }
});

escalationTeamRouter.delete('/escalation-team/:userId', requireRole('admin'), async (req, res, next) => {
  try {
    const [del] = await pool.query('DELETE FROM escalation_team_members WHERE user_id = ?', [req.params.userId]);
    if (del.affectedRows) {
      await audit(req.user.id, 'escalation_team', req.params.userId, 'removed', { user_id: req.params.userId }, null, req.ip);
    }
    res.json({ ok: true });
  } catch (e) { next(e); }
});
