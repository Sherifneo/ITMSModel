// Admin-managed service catalogue: departments -> sections -> service
// categories -> service subcategories. Reads are open to any authenticated
// user (the frontend needs this to render pickers everywhere); writes are
// admin-only. Soft-delete via `active` (already on all four tables from
// migration 001) — never a real DELETE, since tickets/users/projects/teams
// all reference these codes via FK with the MySQL default RESTRICT.
import { Router } from 'express';
import { pool, tx } from '../db.js';
import { requireAuth, requireRole, audit, httpError } from '../middleware.js';

export const catalogRouter = Router();
catalogRouter.use(requireAuth);

const CODE_RE = /^[A-Z][A-Z0-9_]{1,11}$/;

// --------------------------------------------------------------- departments
catalogRouter.get('/departments', async (_req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT code, name_en, name_ar, active FROM departments ORDER BY name_en');
    res.json({ departments: rows });
  } catch (e) { next(e); }
});

catalogRouter.post('/departments', requireRole('admin'), async (req, res, next) => {
  try {
    const { code, nameEn, nameAr } = req.body || {};
    const c = (code || '').trim().toUpperCase();
    const en = (nameEn || '').trim();
    const ar = (nameAr || '').trim();
    if (!CODE_RE.test(c)) throw httpError(400, 'code must be 2-12 uppercase letters/digits/underscore, starting with a letter');
    if (!en || !ar) throw httpError(400, 'name (EN and AR) required');

    try {
      await pool.query('INSERT INTO departments (code, name_en, name_ar) VALUES (?,?,?)', [c, en, ar]);
    } catch (e) {
      if (e.code === 'ER_DUP_ENTRY') throw httpError(409, 'department code already in use');
      throw e;
    }
    await audit(req.user.id, 'department', c, 'created', null, { code: c, name_en: en, name_ar: ar }, req.ip);
    const [[dept]] = await pool.query('SELECT code, name_en, name_ar, active FROM departments WHERE code = ?', [c]);
    res.status(201).json({ department: dept });
  } catch (e) { next(e); }
});

catalogRouter.put('/departments/:code', requireRole('admin'), async (req, res, next) => {
  try {
    const { nameEn, nameAr, active } = req.body || {};
    const [[dept]] = await pool.query('SELECT * FROM departments WHERE code = ?', [req.params.code]);
    if (!dept) throw httpError(404, 'department not found');

    const next_ = {
      name_en: nameEn !== undefined ? (nameEn || '').trim() || dept.name_en : dept.name_en,
      name_ar: nameAr !== undefined ? (nameAr || '').trim() || dept.name_ar : dept.name_ar,
      active: active !== undefined ? (active ? 1 : 0) : dept.active,
    };

    let activeChildren;
    if (next_.active === 0 && dept.active === 1) {
      const [[{ n }]] = await pool.query(
        'SELECT COUNT(*) AS n FROM sections WHERE dept_code = ? AND active = 1', [dept.code]);
      if (n > 0) activeChildren = { sections: n };
    }

    await pool.query('UPDATE departments SET name_en = ?, name_ar = ?, active = ? WHERE code = ?',
      [next_.name_en, next_.name_ar, next_.active, dept.code]);
    await audit(req.user.id, 'department', dept.code, 'updated',
      { name_en: dept.name_en, name_ar: dept.name_ar, active: dept.active }, next_, req.ip);

    const [[updated]] = await pool.query('SELECT code, name_en, name_ar, active FROM departments WHERE code = ?', [dept.code]);
    res.json({ department: updated, ...(activeChildren ? { activeChildren } : {}) });
  } catch (e) { next(e); }
});

// ------------------------------------------------------------------ sections
catalogRouter.get('/sections', async (_req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT code, dept_code, name_en, name_ar, active FROM sections ORDER BY name_en');
    res.json({ sections: rows });
  } catch (e) { next(e); }
});

catalogRouter.post('/sections', requireRole('admin'), async (req, res, next) => {
  try {
    const { code, deptCode, nameEn, nameAr } = req.body || {};
    const c = (code || '').trim().toUpperCase();
    const en = (nameEn || '').trim();
    const ar = (nameAr || '').trim();
    if (!CODE_RE.test(c)) throw httpError(400, 'code must be 2-12 uppercase letters/digits/underscore, starting with a letter');
    if (!en || !ar) throw httpError(400, 'name (EN and AR) required');
    const [[dept]] = await pool.query('SELECT code FROM departments WHERE code = ? AND active = 1', [deptCode]);
    if (!dept) throw httpError(400, 'unknown department');

    try {
      await pool.query('INSERT INTO sections (code, dept_code, name_en, name_ar) VALUES (?,?,?,?)', [c, deptCode, en, ar]);
    } catch (e) {
      if (e.code === 'ER_DUP_ENTRY') throw httpError(409, 'section code already in use');
      throw e;
    }
    await audit(req.user.id, 'section', c, 'created', null, { code: c, dept_code: deptCode, name_en: en, name_ar: ar }, req.ip);
    const [[section]] = await pool.query('SELECT code, dept_code, name_en, name_ar, active FROM sections WHERE code = ?', [c]);
    res.status(201).json({ section });
  } catch (e) { next(e); }
});

catalogRouter.put('/sections/:code', requireRole('admin'), async (req, res, next) => {
  try {
    const { nameEn, nameAr, active } = req.body || {};
    const [[section]] = await pool.query('SELECT * FROM sections WHERE code = ?', [req.params.code]);
    if (!section) throw httpError(404, 'section not found');

    const next_ = {
      name_en: nameEn !== undefined ? (nameEn || '').trim() || section.name_en : section.name_en,
      name_ar: nameAr !== undefined ? (nameAr || '').trim() || section.name_ar : section.name_ar,
      active: active !== undefined ? (active ? 1 : 0) : section.active,
    };

    let activeChildren;
    if (next_.active === 0 && section.active === 1) {
      const [[{ n }]] = await pool.query(
        'SELECT COUNT(*) AS n FROM service_categories WHERE section_code = ? AND active = 1', [section.code]);
      if (n > 0) activeChildren = { categories: n };
    }

    await pool.query('UPDATE sections SET name_en = ?, name_ar = ?, active = ? WHERE code = ?',
      [next_.name_en, next_.name_ar, next_.active, section.code]);
    await audit(req.user.id, 'section', section.code, 'updated',
      { name_en: section.name_en, name_ar: section.name_ar, active: section.active }, next_, req.ip);

    const [[updated]] = await pool.query('SELECT code, dept_code, name_en, name_ar, active FROM sections WHERE code = ?', [section.code]);
    res.json({ section: updated, ...(activeChildren ? { activeChildren } : {}) });
  } catch (e) { next(e); }
});

// ---------------------------------------------------------------- categories
catalogRouter.get('/categories', async (_req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT code, section_code, name_en, name_ar, icon, active FROM service_categories ORDER BY name_en');
    res.json({ categories: rows });
  } catch (e) { next(e); }
});

catalogRouter.post('/categories', requireRole('admin'), async (req, res, next) => {
  try {
    const { code, sectionCode, nameEn, nameAr, icon } = req.body || {};
    const c = (code || '').trim().toUpperCase();
    const en = (nameEn || '').trim();
    const ar = (nameAr || '').trim();
    if (!CODE_RE.test(c)) throw httpError(400, 'code must be 2-12 uppercase letters/digits/underscore, starting with a letter');
    if (!en || !ar) throw httpError(400, 'name (EN and AR) required');
    const [[section]] = await pool.query('SELECT code FROM sections WHERE code = ? AND active = 1', [sectionCode]);
    if (!section) throw httpError(400, 'unknown section');

    try {
      await pool.query('INSERT INTO service_categories (code, section_code, name_en, name_ar, icon) VALUES (?,?,?,?,?)',
        [c, sectionCode, en, ar, (icon || '').trim().slice(0, 8) || null]);
    } catch (e) {
      if (e.code === 'ER_DUP_ENTRY') throw httpError(409, 'category code already in use');
      throw e;
    }
    await audit(req.user.id, 'service_category', c, 'created', null,
      { code: c, section_code: sectionCode, name_en: en, name_ar: ar }, req.ip);
    const [[cat]] = await pool.query(
      'SELECT code, section_code, name_en, name_ar, icon, active FROM service_categories WHERE code = ?', [c]);
    res.status(201).json({ category: cat });
  } catch (e) { next(e); }
});

catalogRouter.put('/categories/:code', requireRole('admin'), async (req, res, next) => {
  try {
    const { nameEn, nameAr, icon, active } = req.body || {};
    const [[cat]] = await pool.query('SELECT * FROM service_categories WHERE code = ?', [req.params.code]);
    if (!cat) throw httpError(404, 'category not found');

    const next_ = {
      name_en: nameEn !== undefined ? (nameEn || '').trim() || cat.name_en : cat.name_en,
      name_ar: nameAr !== undefined ? (nameAr || '').trim() || cat.name_ar : cat.name_ar,
      icon: icon !== undefined ? ((icon || '').trim().slice(0, 8) || null) : cat.icon,
      active: active !== undefined ? (active ? 1 : 0) : cat.active,
    };

    let activeChildren;
    if (next_.active === 0 && cat.active === 1) {
      const [[{ n }]] = await pool.query(
        'SELECT COUNT(*) AS n FROM service_subcategories WHERE category_code = ? AND active = 1', [cat.code]);
      if (n > 0) activeChildren = { subcategories: n };
    }

    await pool.query('UPDATE service_categories SET name_en = ?, name_ar = ?, icon = ?, active = ? WHERE code = ?',
      [next_.name_en, next_.name_ar, next_.icon, next_.active, cat.code]);
    await audit(req.user.id, 'service_category', cat.code, 'updated',
      { name_en: cat.name_en, name_ar: cat.name_ar, icon: cat.icon, active: cat.active }, next_, req.ip);

    const [[updated]] = await pool.query(
      'SELECT code, section_code, name_en, name_ar, icon, active FROM service_categories WHERE code = ?', [cat.code]);
    res.json({ category: updated, ...(activeChildren ? { activeChildren } : {}) });
  } catch (e) { next(e); }
});

// ------------------------------------------------------------- subcategories
catalogRouter.get('/subcategories', async (_req, res, next) => {
  try {
    const [rows] = await pool.query(
      'SELECT code, category_code, name_en, name_ar, requires_approval, active FROM service_subcategories ORDER BY name_en');
    res.json({ subcategories: rows });
  } catch (e) { next(e); }
});

// Dynamic per-service ticket fields — most subcategories have none (plain
// title+description form still applies); this returns an empty array for
// those, not an error, so the frontend can call it unconditionally.
catalogRouter.get('/subcategories/:code/fields', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT field_key, label_en, label_ar, field_type, options, required
       FROM subcategory_fields WHERE subcategory_code = ? ORDER BY sort_order`, [req.params.code]);
    res.json({ fields: rows });
  } catch (e) { next(e); }
});

// ------------------------------------------------------------ knowledge base
// Suggestion during ticket creation: simple subcategory-code match, no
// full-text search infrastructure (matches the roadmap's demo scope).
catalogRouter.get('/kb/articles', async (req, res, next) => {
  try {
    const { subcategoryCode, status } = req.query;
    const where = [];
    const params = [];
    if (subcategoryCode) { where.push('service_subcategory_code = ?'); params.push(subcategoryCode); }
    if (status) { where.push('status = ?'); params.push(status); }
    else { where.push("status = 'published'"); }
    const [rows] = await pool.query(
      `SELECT * FROM kb_articles ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY updated_at DESC`, params);
    res.json({ articles: rows });
  } catch (e) { next(e); }
});

catalogRouter.get('/kb/articles/:id', async (req, res, next) => {
  try {
    const [[article]] = await pool.query('SELECT * FROM kb_articles WHERE id = ?', [req.params.id]);
    if (!article) throw httpError(404, 'article not found');
    res.json({ article });
  } catch (e) { next(e); }
});

catalogRouter.post('/kb/articles', requireRole('admin'), async (req, res, next) => {
  try {
    const { titleEn, titleAr, serviceSubcategoryCode, symptoms, resolution, workaround, reviewDate, status } = req.body || {};
    const tEn = (titleEn || '').trim();
    const tAr = (titleAr || '').trim();
    const res_ = (resolution || '').trim();
    if (!tEn || !tAr) throw httpError(400, 'title (EN and AR) required');
    if (!res_) throw httpError(400, 'resolution required');
    const st = ['draft', 'published', 'archived'].includes(status) ? status : 'draft';

    const [ins] = await pool.query(
      `INSERT INTO kb_articles (title_en, title_ar, service_subcategory_code, symptoms, resolution, workaround, owner_id, review_date, status)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [tEn, tAr, serviceSubcategoryCode || null, symptoms?.trim() || null, res_, workaround?.trim() || null,
        req.user.id, reviewDate || null, st]);
    await audit(req.user.id, 'kb_article', ins.insertId, 'created', null, { titleEn: tEn }, req.ip);
    res.status(201).json({ id: ins.insertId });
  } catch (e) { next(e); }
});

catalogRouter.put('/kb/articles/:id', requireRole('admin'), async (req, res, next) => {
  try {
    const [[article]] = await pool.query('SELECT * FROM kb_articles WHERE id = ?', [req.params.id]);
    if (!article) throw httpError(404, 'article not found');
    const { titleEn, titleAr, serviceSubcategoryCode, symptoms, resolution, workaround, reviewDate, status } = req.body || {};
    const next_ = {
      title_en: titleEn !== undefined ? (titleEn?.trim() || article.title_en) : article.title_en,
      title_ar: titleAr !== undefined ? (titleAr?.trim() || article.title_ar) : article.title_ar,
      service_subcategory_code: serviceSubcategoryCode !== undefined ? (serviceSubcategoryCode || null) : article.service_subcategory_code,
      symptoms: symptoms !== undefined ? (symptoms?.trim() || null) : article.symptoms,
      resolution: resolution !== undefined ? (resolution?.trim() || article.resolution) : article.resolution,
      workaround: workaround !== undefined ? (workaround?.trim() || null) : article.workaround,
      review_date: reviewDate !== undefined ? (reviewDate || null) : article.review_date,
      status: ['draft', 'published', 'archived'].includes(status) ? status : article.status,
    };
    await pool.query(
      `UPDATE kb_articles SET title_en=?, title_ar=?, service_subcategory_code=?, symptoms=?, resolution=?, workaround=?, review_date=?, status=? WHERE id = ?`,
      [next_.title_en, next_.title_ar, next_.service_subcategory_code, next_.symptoms, next_.resolution, next_.workaround, next_.review_date, next_.status, article.id]);
    await audit(req.user.id, 'kb_article', article.id, 'updated', { status: article.status }, { status: next_.status }, req.ip);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

catalogRouter.post('/subcategories', requireRole('admin'), async (req, res, next) => {
  try {
    const { code, categoryCode, nameEn, nameAr, requiresApproval } = req.body || {};
    const c = (code || '').trim().toUpperCase();
    const en = (nameEn || '').trim();
    const ar = (nameAr || '').trim();
    if (!/^[A-Z][A-Z0-9_]{1,19}$/.test(c)) throw httpError(400, 'code must be 2-20 uppercase letters/digits/underscore, starting with a letter');
    if (!en || !ar) throw httpError(400, 'name (EN and AR) required');
    const [[cat]] = await pool.query('SELECT code FROM service_categories WHERE code = ? AND active = 1', [categoryCode]);
    if (!cat) throw httpError(400, 'unknown category');

    try {
      await pool.query(
        'INSERT INTO service_subcategories (code, category_code, name_en, name_ar, requires_approval) VALUES (?,?,?,?,?)',
        [c, categoryCode, en, ar, requiresApproval ? 1 : 0]);
    } catch (e) {
      if (e.code === 'ER_DUP_ENTRY') throw httpError(409, 'subcategory code already in use');
      throw e;
    }
    await audit(req.user.id, 'service_subcategory', c, 'created', null,
      { code: c, category_code: categoryCode, name_en: en, name_ar: ar, requires_approval: !!requiresApproval }, req.ip);
    const [[sub]] = await pool.query(
      'SELECT code, category_code, name_en, name_ar, requires_approval, active FROM service_subcategories WHERE code = ?', [c]);
    res.status(201).json({ subcategory: sub });
  } catch (e) { next(e); }
});

catalogRouter.put('/subcategories/:code', requireRole('admin'), async (req, res, next) => {
  try {
    const { nameEn, nameAr, requiresApproval, active } = req.body || {};
    const [[sub]] = await pool.query('SELECT * FROM service_subcategories WHERE code = ?', [req.params.code]);
    if (!sub) throw httpError(404, 'subcategory not found');

    const next_ = {
      name_en: nameEn !== undefined ? (nameEn || '').trim() || sub.name_en : sub.name_en,
      name_ar: nameAr !== undefined ? (nameAr || '').trim() || sub.name_ar : sub.name_ar,
      requires_approval: requiresApproval !== undefined ? (requiresApproval ? 1 : 0) : sub.requires_approval,
      active: active !== undefined ? (active ? 1 : 0) : sub.active,
    };

    await pool.query(
      'UPDATE service_subcategories SET name_en = ?, name_ar = ?, requires_approval = ?, active = ? WHERE code = ?',
      [next_.name_en, next_.name_ar, next_.requires_approval, next_.active, sub.code]);
    await audit(req.user.id, 'service_subcategory', sub.code, 'updated', {
      name_en: sub.name_en, name_ar: sub.name_ar, requires_approval: sub.requires_approval, active: sub.active,
    }, next_, req.ip);

    const [[updated]] = await pool.query(
      'SELECT code, category_code, name_en, name_ar, requires_approval, active FROM service_subcategories WHERE code = ?', [sub.code]);
    res.json({ subcategory: updated });
  } catch (e) { next(e); }
});

// ------------------------------------------------- approval chain steps
// Admin-configured approval steps per subcategory, resolved live by
// buildTicketApprovalChain() (backend/src/workforce.js) at ticket-creation
// time. Workforce v2 has no manager/reporting-line data, so there is no
// automatic "requester's manager" step — every step here is explicit.
// step_order is kept contiguous from 1 by the DELETE route below.
catalogRouter.get('/subcategories/:code/approval-steps', async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT s.id, s.step_order, s.dept_code, s.approver_user_id,
              u.name_en AS approver_name_en, u.name_ar AS approver_name_ar
       FROM approval_chain_steps s JOIN users u ON u.id = s.approver_user_id
       WHERE s.subcategory_code = ? ORDER BY s.step_order`, [req.params.code]);
    res.json({ steps: rows });
  } catch (e) { next(e); }
});

catalogRouter.post('/subcategories/:code/approval-steps', requireRole('admin'), async (req, res, next) => {
  try {
    const { approverUserId } = req.body || {};
    // Department is derived from the subcategory's real ownership chain,
    // never taken from client input — an admin previously could set
    // dept_code to any department (only checked that the approver
    // belonged to whatever was sent), which let a step's department
    // silently diverge from the subcategory it's actually gating.
    const [[sub]] = await pool.query(
      `SELECT sub.code, sec.dept_code FROM service_subcategories sub
       JOIN service_categories cat ON cat.code = sub.category_code
       JOIN sections sec ON sec.code = cat.section_code
       WHERE sub.code = ?`, [req.params.code]);
    if (!sub) throw httpError(404, 'subcategory not found');
    const deptCode = sub.dept_code;
    const [[approver]] = await pool.query(
      'SELECT id FROM users WHERE id = ? AND dept_code = ? AND active = 1', [approverUserId, deptCode]);
    if (!approver) throw httpError(400, 'approver must be an active user in the subcategory\'s owning department');

    const [existing] = await pool.query(
      'SELECT step_order, approver_user_id FROM approval_chain_steps WHERE subcategory_code = ? ORDER BY step_order', [sub.code]);
    // Duplicate-approver rule: a configured step cannot repeat the approver
    // of the immediately preceding configured step.
    const last = existing[existing.length - 1];
    if (last && last.approver_user_id === Number(approverUserId)) {
      throw httpError(400, 'This approver is already the previous approval step.');
    }

    const nextOrder = last ? last.step_order + 1 : 2;
    await pool.query(
      'INSERT INTO approval_chain_steps (subcategory_code, step_order, dept_code, approver_user_id, created_by) VALUES (?,?,?,?,?)',
      [sub.code, nextOrder, deptCode, approverUserId, req.user.id]);
    await audit(req.user.id, 'approval_chain_step', sub.code, 'added', null,
      { deptCode, approverUserId, step_order: nextOrder }, req.ip);
    res.status(201).json({ ok: true, stepOrder: nextOrder });
  } catch (e) { next(e); }
});

catalogRouter.delete('/subcategories/:code/approval-steps/:stepId', requireRole('admin'), async (req, res, next) => {
  try {
    const [[step]] = await pool.query(
      'SELECT * FROM approval_chain_steps WHERE id = ? AND subcategory_code = ?', [req.params.stepId, req.params.code]);
    if (!step) throw httpError(404, 'step not found');
    await tx(async (conn) => {
      await conn.query('DELETE FROM approval_chain_steps WHERE id = ?', [step.id]);
      const [rest] = await conn.query(
        'SELECT id FROM approval_chain_steps WHERE subcategory_code = ? ORDER BY step_order', [req.params.code]);
      let order = 2;
      for (const r of rest) {
        await conn.query('UPDATE approval_chain_steps SET step_order = ? WHERE id = ?', [order, r.id]);
        order += 1;
      }
    });
    await audit(req.user.id, 'approval_chain_step', req.params.code, 'removed', { step_order: step.step_order }, null, req.ip);
    res.json({ ok: true });
  } catch (e) { next(e); }
});
