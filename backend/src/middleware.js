import { pool } from './db.js';
import { hashToken } from './authcore.js';
import { config } from './config.js';

export async function audit(actorId, entity, entityId, action, oldValue, newValue, ip) {
  await pool.query(
    'INSERT INTO audit_logs (actor_id, entity, entity_id, action, old_value, new_value, ip) VALUES (?,?,?,?,?,?,?)',
    [actorId, entity, String(entityId), action,
      oldValue == null ? null : JSON.stringify(oldValue),
      newValue == null ? null : JSON.stringify(newValue), ip || null],
  );
}

export async function notify(userId, bodyEn, bodyAr) {
  await pool.query('INSERT INTO notifications (user_id, body_en, body_ar) VALUES (?,?,?)',
    [userId, bodyEn.slice(0, 400), bodyAr.slice(0, 400)]);
}

export function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'auth_required' });
  pool.query(
    `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.revoked_at IS NULL AND s.expires_at > NOW() AND u.active = 1`,
    [hashToken(token, config.tokenPepper)],
  ).then(([rows]) => {
    if (!rows.length) return res.status(401).json({ error: 'invalid_session' });
    const { password_hash, ...user } = rows[0];
    req.user = user;
    next();
  }).catch(next);
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) return res.status(403).json({ error: 'forbidden' });
    next();
  };
}

// Workforce access is restricted to one named account rather than a role —
// it carries real HR PII (national ID numbers, birth dates) that no other
// role, including plain 'admin', should see by default. A single hardcoded
// email is deliberate here: broadening this to more people is a decision
// for the owner to make explicitly, not something a role addition should
// do silently.
const WORKFORCE_ALLOWED_EMAILS = ['admin.owner@example.com'];
export function requireWorkforceAccess(req, res, next) {
  if (!WORKFORCE_ALLOWED_EMAILS.includes(req.user.email)) return res.status(403).json({ error: 'forbidden' });
  next();
}

export function errorHandler(err, req, res, _next) {
  console.error(`[${new Date().toISOString()}]`, req.method, req.path, err.message);
  if (res.headersSent) return;
  res.status(err.status || 500).json({ error: err.expose ? err.message : 'internal_error' });
}

export function httpError(status, message) {
  const e = new Error(message);
  e.status = status;
  e.expose = true;
  return e;
}
