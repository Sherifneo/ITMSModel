import express from 'express';
import { config } from './config.js';
import { authRouter } from './routes/auth.js';
import { ticketsRouter } from './routes/tickets.js';
import { approvalsRouter } from './routes/approvals.js';
import { projectsRouter } from './routes/projects.js';
import { teamsRouter } from './routes/teams.js';
import { reportsRouter } from './routes/reports.js';
import { usersRouter } from './routes/users.js';
import { catalogRouter } from './routes/catalog.js';
import { slaRouter } from './routes/sla.js';
import { escalationTeamRouter } from './routes/escalation-team.js';
import { workforceRouter } from './routes/workforce.js';
import { assetsRouter } from './routes/assets.js';
import { rotaRouter } from './routes/rota.js';
import { tmsTasksRouter } from './routes/tasks.js';
import { requireAuth, errorHandler } from './middleware.js';
import { pool } from './db.js';
import { loadSlaTable, loadPriorityMatrix, loadEscalationLevels } from './rules.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  // CORS: frontend origin only.
  app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', config.corsOrigin);
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    // The frontend fetches attachments as blobs and needs the filename header.
    res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition, Content-Length');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });

  app.get('/health', async (_req, res) => {
    try { await pool.query('SELECT 1'); res.json({ ok: true }); }
    catch { res.status(503).json({ ok: false, db: 'unreachable' }); }
  });

  app.use('/auth', authRouter);
  app.use('/tickets', ticketsRouter);
  app.use('/approvals', approvalsRouter);
  app.use('/projects', projectsRouter);
  app.use('/teams', teamsRouter);
  app.use('/reports', reportsRouter);
  app.use('/', catalogRouter);
  app.use('/', slaRouter);
  app.use('/', escalationTeamRouter);
  app.use('/workforce', workforceRouter);
  app.use('/', assetsRouter);
  app.use('/rota', rotaRouter);
  app.use('/tasks', tmsTasksRouter);

  // Read-only directory: names/roles only, no credentials — the frontend
  // needs this to render requester/assignee/owner names and avatars.
  app.get('/users', requireAuth, async (_req, res, next) => {
    try {
      const [rows] = await pool.query(
        `SELECT id, email, personnel_number, name_en, name_ar, title_en, title_ar, role, dept_code, section_code, avatar_url, bio
         FROM users WHERE active = 1 ORDER BY name_en`);
      res.json({ users: rows });
    } catch (e) { next(e); }
  });
  app.use('/users', usersRouter);

  app.get('/notifications', requireAuth, async (req, res, next) => {
    try {
      const [rows] = await pool.query(
        'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50', [req.user.id]);
      res.json({ notifications: rows });
    } catch (e) { next(e); }
  });
  app.post('/notifications/read-all', requireAuth, async (req, res, next) => {
    try {
      await pool.query('UPDATE notifications SET read_at = NOW() WHERE user_id = ? AND read_at IS NULL', [req.user.id]);
      res.json({ ok: true });
    } catch (e) { next(e); }
  });

  app.use(errorHandler);
  return app;
}

// Hostinger/Passenger loads this file directly as the startup file and
// expects the entry point to call listen() unconditionally (no
// `require.main === module` guard — Passenger's own docs warn against it,
// since it manages the process and supplies PORT itself).
const app = createApp();
app.listen(config.port, () => {
  console.log(`SBAHC PMTS API listening on :${config.port}`);
});
// Best-effort — a failed load just means SLA_TABLE/PRIORITY_MATRIX keep
// their hardcoded fallback literals until the next successful admin edit
// (routes/sla.js reloads them after every write), so this must never block
// startup or crash the process on a slow/unreachable DB at boot.
loadSlaTable(pool).catch((e) => console.error('loadSlaTable failed at boot:', e.message));
loadPriorityMatrix(pool).catch((e) => console.error('loadPriorityMatrix failed at boot:', e.message));
loadEscalationLevels(pool).catch((e) => console.error('loadEscalationLevels failed at boot:', e.message));
