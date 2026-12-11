import { Router } from 'express';
import { pool } from '../db.js';
import { newToken, hashToken, verifyPassword } from '../authcore.js';
import { config } from '../config.js';
import { requireAuth, audit, httpError } from '../middleware.js';

export const authRouter = Router();

authRouter.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) throw httpError(400, 'email and password required');
    const [rows] = await pool.query('SELECT * FROM users WHERE email = ? AND active = 1', [email]);
    const user = rows[0];
    if (!user || !(await verifyPassword(password, user.password_hash))) {
      await audit(null, 'session', email, 'login_failed', null, null, req.ip);
      throw httpError(401, 'invalid credentials');
    }
    const token = newToken();
    await pool.query(
      'INSERT INTO sessions (user_id, token_hash, expires_at) VALUES (?,?, DATE_ADD(NOW(), INTERVAL ? HOUR))',
      [user.id, hashToken(token, config.tokenPepper), config.sessionHours],
    );
    await audit(user.id, 'session', user.id, 'login', null, null, req.ip);
    const { password_hash, ...safe } = user;
    res.json({ token, user: safe });
  } catch (e) { next(e); }
});

authRouter.post('/logout', requireAuth, async (req, res, next) => {
  try {
    const token = req.headers.authorization.slice(7);
    await pool.query('UPDATE sessions SET revoked_at = NOW() WHERE token_hash = ?',
      [hashToken(token, config.tokenPepper)]);
    await audit(req.user.id, 'session', req.user.id, 'logout', null, null, req.ip);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

authRouter.get('/me', requireAuth, (req, res) => res.json({ user: req.user }));
