// Teams module: named delivery teams with real membership rows, referenced by
// projects.team_id. Mutations are limited to portfolio governance roles.
import { Router } from 'express';
import { pool, tx } from '../db.js';
import { requireAuth, audit, notify, httpError } from '../middleware.js';
import { canManageTeams } from '../rules.js';

export const teamsRouter = Router();
teamsRouter.use(requireAuth);

function requireManager(user) {
  if (!canManageTeams(user.role)) throw httpError(403, 'not permitted to manage teams');
}

async function membersOf(teamIds) {
  if (!teamIds.length) return new Map();
  const [rows] = await pool.query(
    `SELECT m.team_id, m.user_id, m.role_in_team, u.name_en, u.name_ar, u.role, u.dept_code, u.section_code
     FROM team_members m JOIN users u ON u.id = m.user_id
     WHERE m.team_id IN (${teamIds.map(() => '?').join(',')}) AND u.active = 1
     ORDER BY u.name_en`, teamIds);
  const byTeam = new Map(teamIds.map((id) => [id, []]));
  for (const r of rows) byTeam.get(r.team_id)?.push(r);
  return byTeam;
}

teamsRouter.get('/', async (req, res, next) => {
  try {
    const params = [];
    let where = 't.active = 1';
    if (req.query.dept) { where += ' AND t.dept_code = ?'; params.push(req.query.dept); }
    const [teams] = await pool.query(
      `SELECT t.*, (SELECT COUNT(*) FROM projects p WHERE p.team_id = t.id) AS project_count
       FROM teams t WHERE ${where} ORDER BY t.name_en`, params);
    const byTeam = await membersOf(teams.map((t) => t.id));
    res.json({ teams: teams.map((t) => ({ ...t, members: byTeam.get(t.id) || [] })) });
  } catch (e) { next(e); }
});

teamsRouter.get('/:id', async (req, res, next) => {
  try {
    const [[team]] = await pool.query('SELECT * FROM teams WHERE id = ? AND active = 1', [req.params.id]);
    if (!team) throw httpError(404, 'team not found');
    const byTeam = await membersOf([team.id]);
    const [projects] = await pool.query(
      'SELECT id, code, name_en, name_ar, status, completion FROM projects WHERE team_id = ? ORDER BY code', [team.id]);
    res.json({ team: { ...team, members: byTeam.get(team.id) || [] }, projects });
  } catch (e) { next(e); }
});

teamsRouter.post('/', async (req, res, next) => {
  try {
    requireManager(req.user);
    const { nameEn, nameAr, deptCode, memberIds } = req.body || {};
    const en = (nameEn || '').trim();
    if (!en) throw httpError(400, 'team name required');
    const ar = (nameAr || '').trim() || en;
    if (deptCode) {
      const [[dept]] = await pool.query('SELECT code FROM departments WHERE code = ? AND active = 1', [deptCode]);
      if (!dept) throw httpError(400, 'unknown department');
    }
    const ids = [...new Set(Array.isArray(memberIds) ? memberIds.map(Number).filter(Boolean) : [])];
    if (ids.length) {
      const [found] = await pool.query(
        `SELECT id FROM users WHERE active = 1 AND id IN (${ids.map(() => '?').join(',')})`, ids);
      if (found.length !== ids.length) throw httpError(400, 'one or more members not found or inactive');
    }

    const id = await tx(async (conn) => {
      const [ins] = await conn.query(
        'INSERT INTO teams (name_en, name_ar, dept_code, created_by) VALUES (?,?,?,?)',
        [en, ar, deptCode || null, req.user.id]);
      for (const uid of ids) {
        await conn.query('INSERT INTO team_members (team_id, user_id) VALUES (?,?)', [ins.insertId, uid]);
      }
      return ins.insertId;
    });

    await audit(req.user.id, 'team', id, 'created', null, { name: en, dept: deptCode || null, members: ids }, req.ip);
    for (const uid of ids) {
      if (uid !== req.user.id) await notify(uid, `You were added to the team "${en}"`, `تمت إضافتك إلى فريق «${ar}»`);
    }
    res.status(201).json({ id });
  } catch (e) { next(e); }
});

teamsRouter.post('/:id/members', async (req, res, next) => {
  try {
    requireManager(req.user);
    const { userId, roleInTeam } = req.body || {};
    if (!userId) throw httpError(400, 'userId required');
    const [[team]] = await pool.query('SELECT * FROM teams WHERE id = ? AND active = 1', [req.params.id]);
    if (!team) throw httpError(404, 'team not found');
    const [[member]] = await pool.query('SELECT id, name_en, name_ar FROM users WHERE id = ? AND active = 1', [userId]);
    if (!member) throw httpError(400, 'user not found or inactive');
    const [[existing]] = await pool.query('SELECT user_id FROM team_members WHERE team_id = ? AND user_id = ?', [team.id, member.id]);
    if (existing) throw httpError(400, 'user is already a member of this team');

    await pool.query('INSERT INTO team_members (team_id, user_id, role_in_team) VALUES (?,?,?)',
      [team.id, member.id, roleInTeam?.trim() || null]);
    await audit(req.user.id, 'team', team.id, 'member_added', null, { user: member.id }, req.ip);
    if (member.id !== req.user.id) {
      await notify(member.id, `You were added to the team "${team.name_en}"`, `تمت إضافتك إلى فريق «${team.name_ar}»`);
    }
    res.status(201).json({ ok: true });
  } catch (e) { next(e); }
});

teamsRouter.delete('/:id/members/:userId', async (req, res, next) => {
  try {
    requireManager(req.user);
    const [[team]] = await pool.query('SELECT * FROM teams WHERE id = ? AND active = 1', [req.params.id]);
    if (!team) throw httpError(404, 'team not found');
    const [result] = await pool.query('DELETE FROM team_members WHERE team_id = ? AND user_id = ?',
      [team.id, req.params.userId]);
    if (!result.affectedRows) throw httpError(404, 'membership not found');
    await audit(req.user.id, 'team', team.id, 'member_removed', { user: Number(req.params.userId) }, null, req.ip);
    res.json({ ok: true });
  } catch (e) { next(e); }
});
