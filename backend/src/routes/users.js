// User directory: read-only listing lives inline in app.js (predates this
// router). Admin-only editing of personnel number, title, and department/
// section/role assignment lives here.
import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth, requireRole, audit, httpError } from '../middleware.js';
import { hashPassword } from '../authcore.js';
import { mkdir } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import multer from 'multer';
import { config } from '../config.js';
import path from 'node:path';

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      mkdir(config.uploadDir, { recursive: true })
        .then(() => cb(null, config.uploadDir)).catch(cb);
    },
    filename: (_req, file, cb) => {
      cb(null, 'avatar_' + randomBytes(8).toString('hex') + path.extname(file.originalname));
    }
  }),
  limits: { fileSize: 2 * 1024 * 1024 } // 2MB limit
});

export const usersRouter = Router();

import { stat } from 'node:fs/promises';

usersRouter.get('/avatars/:filename', async (req, res, next) => {
  try {
    const filename = req.params.filename;
    if (!filename || filename.includes('/') || filename.includes('\\') || filename.includes('..')) {
      throw httpError(400, 'invalid filename');
    }
    const fullPath = path.join(config.uploadDir, filename);
    try {
      await stat(fullPath);
      res.sendFile(path.resolve(fullPath));
    } catch {
      res.status(404).send('Not found');
    }
  } catch(e) { next(e); }
});

usersRouter.use(requireAuth);

const EDITABLE_ROLES = ['admin', 'ict_manager', 'section_manager', 'dept_head', 'agent', 'staff', 'auditor'];

usersRouter.get('/me', async (req, res, next) => {
  try {
    const [[user]] = await pool.query(
      'SELECT id, email, personnel_number, name_en, name_ar, title_en, title_ar, role, dept_code, section_code, avatar_url, bio FROM users WHERE id = ?',
      [req.user.id]
    );
    res.json({ user });
  } catch(e) { next(e); }
});

usersRouter.put('/me', async (req, res, next) => {
  try {
    const { titleEn, titleAr, bio } = req.body || {};
    await pool.query(
      'UPDATE users SET title_en = COALESCE(?, title_en), title_ar = COALESCE(?, title_ar), bio = COALESCE(?, bio) WHERE id = ?',
      [titleEn, titleAr, bio, req.user.id]
    );
    const [[updated]] = await pool.query(
      'SELECT id, email, personnel_number, name_en, name_ar, title_en, title_ar, role, dept_code, section_code, avatar_url, bio FROM users WHERE id = ?',
      [req.user.id]
    );
    res.json({ user: updated });
  } catch(e) { next(e); }
});

usersRouter.post('/me/avatar', upload.single('avatar'), async (req, res, next) => {
  try {
    if (!req.file) throw httpError(400, 'no file uploaded');
    const filename = req.file.filename;
    
    // We store just the filename. It will be served statically from the uploads dir.
    await pool.query('UPDATE users SET avatar_url = ? WHERE id = ?', [filename, req.user.id]);
    
    res.json({ avatar_url: filename });
  } catch (e) { next(e); }
});

usersRouter.put('/:id', requireRole('admin'), async (req, res, next) => {
  try {
    const { personnelNumber, titleEn, titleAr, deptCode, sectionCode, role } = req.body || {};
    const [[user]] = await pool.query('SELECT * FROM users WHERE id = ?', [req.params.id]);
    if (!user) throw httpError(404, 'user not found');
    if (role !== undefined && !EDITABLE_ROLES.includes(role)) throw httpError(400, 'invalid role');

    const next_ = {
      personnel_number: personnelNumber !== undefined ? (personnelNumber?.trim().slice(0, 20) || null) : user.personnel_number,
      title_en: titleEn !== undefined ? (titleEn?.trim().slice(0, 120) || null) : user.title_en,
      title_ar: titleAr !== undefined ? (titleAr?.trim().slice(0, 120) || null) : user.title_ar,
      dept_code: deptCode !== undefined ? deptCode : user.dept_code,
      section_code: sectionCode !== undefined ? (sectionCode || null) : user.section_code,
      role: role !== undefined ? role : user.role,
    };

    try {
      await pool.query(
        `UPDATE users SET personnel_number = ?, title_en = ?, title_ar = ?, dept_code = ?, section_code = ?, role = ?
         WHERE id = ?`,
        [next_.personnel_number, next_.title_en, next_.title_ar, next_.dept_code, next_.section_code, next_.role, user.id]);
    } catch (e) {
      if (e.code === 'ER_DUP_ENTRY') throw httpError(409, 'personnel number already in use');
      throw e;
    }

    await audit(req.user.id, 'user', user.id, 'updated', {
      personnel_number: user.personnel_number, title_en: user.title_en, dept_code: user.dept_code,
      section_code: user.section_code, role: user.role,
    }, next_, req.ip);

    const [[updated]] = await pool.query(
      'SELECT id, email, personnel_number, name_en, name_ar, title_en, title_ar, role, dept_code, section_code, avatar_url, bio FROM users WHERE id = ?',
      [user.id]);
    res.json({ user: updated });
  } catch (e) { next(e); }
});

// Kept separate from PUT /:id (profile fields) — a password change is a
// distinct, more sensitive action and shouldn't ride along as a side
// effect of an unrelated edit. No minimum-length rule here: this mirrors
// the shared temp password already in use across every seeded account
// (owner's explicit call), not a new security bar this route invents.
usersRouter.post('/:id/password', requireRole('admin'), async (req, res, next) => {
  try {
    const { password } = req.body || {};
    if (!password) throw httpError(400, 'password required');
    const [[user]] = await pool.query('SELECT id FROM users WHERE id = ?', [req.params.id]);
    if (!user) throw httpError(404, 'user not found');

    const hash = await hashPassword(password);
    await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [hash, user.id]);
    await audit(req.user.id, 'user', user.id, 'password_changed', null, null, req.ip);
    res.json({ ok: true });
  } catch (e) { next(e); }
});
