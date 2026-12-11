// Assets and Configuration Items — read-only reference data most tickets
// never touch, optionally linked from a ticket (tickets.asset_id/ci_id).
// Reads open to any authenticated user (same convention as catalog.js —
// the ticket-creation asset picker needs the list); writes admin-only.
import { Router } from 'express';
import { pool } from '../db.js';
import { requireAuth, requireRole, audit, httpError } from '../middleware.js';

export const assetsRouter = Router();
assetsRouter.use(requireAuth);

const ASSET_TYPES = ['laptop', 'desktop', 'printer', 'monitor', 'mobile', 'server', 'network_device', 'other'];
const ASSET_STATUSES = ['in_use', 'in_stock', 'under_repair', 'retired'];
const CI_TYPES = ['application', 'system', 'server', 'database', 'network_device', 'integration', 'azure_service', 'other'];
const CI_STATUSES = ['active', 'maintenance', 'retired'];

assetsRouter.get('/assets', async (req, res, next) => {
  try {
    const { q } = req.query;
    const where = [];
    const params = [];
    if (q?.trim()) {
      where.push('(asset_tag LIKE ? OR manufacturer LIKE ? OR model LIKE ? OR serial LIKE ?)');
      const like = `%${q.trim()}%`;
      params.push(like, like, like, like);
    }
    const [rows] = await pool.query(
      `SELECT a.*, u.name_en AS user_name FROM assets a LEFT JOIN users u ON u.id = a.user_id
       ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY a.asset_tag`, params);
    res.json({ assets: rows });
  } catch (e) { next(e); }
});

assetsRouter.post('/assets', requireRole('admin'), async (req, res, next) => {
  try {
    const { assetTag, type, manufacturer, model, serial, userId, deptCode, location, status } = req.body || {};
    const tag = (assetTag || '').trim();
    if (!tag) throw httpError(400, 'assetTag required');
    if (!ASSET_TYPES.includes(type)) throw httpError(400, 'invalid type');
    const st = ASSET_STATUSES.includes(status) ? status : 'in_use';

    try {
      const [ins] = await pool.query(
        `INSERT INTO assets (asset_tag, type, manufacturer, model, serial, user_id, dept_code, location, status)
         VALUES (?,?,?,?,?,?,?,?,?)`,
        [tag, type, manufacturer?.trim() || null, model?.trim() || null, serial?.trim() || null,
          userId || null, deptCode || null, location?.trim() || null, st]);
      await audit(req.user.id, 'asset', ins.insertId, 'created', null, { assetTag: tag, type }, req.ip);
      res.status(201).json({ id: ins.insertId });
    } catch (e) {
      if (e.code === 'ER_DUP_ENTRY') throw httpError(409, 'asset tag already in use');
      throw e;
    }
  } catch (e) { next(e); }
});

assetsRouter.put('/assets/:id', requireRole('admin'), async (req, res, next) => {
  try {
    const [[asset]] = await pool.query('SELECT * FROM assets WHERE id = ?', [req.params.id]);
    if (!asset) throw httpError(404, 'asset not found');
    const { manufacturer, model, serial, userId, deptCode, location, status } = req.body || {};
    const next_ = {
      manufacturer: manufacturer !== undefined ? (manufacturer?.trim() || null) : asset.manufacturer,
      model: model !== undefined ? (model?.trim() || null) : asset.model,
      serial: serial !== undefined ? (serial?.trim() || null) : asset.serial,
      user_id: userId !== undefined ? (userId || null) : asset.user_id,
      dept_code: deptCode !== undefined ? (deptCode || null) : asset.dept_code,
      location: location !== undefined ? (location?.trim() || null) : asset.location,
      status: ASSET_STATUSES.includes(status) ? status : asset.status,
    };
    await pool.query(
      'UPDATE assets SET manufacturer=?, model=?, serial=?, user_id=?, dept_code=?, location=?, status=? WHERE id = ?',
      [next_.manufacturer, next_.model, next_.serial, next_.user_id, next_.dept_code, next_.location, next_.status, asset.id]);
    await audit(req.user.id, 'asset', asset.id, 'updated', { status: asset.status }, { status: next_.status }, req.ip);
    res.json({ ok: true });
  } catch (e) { next(e); }
});

assetsRouter.get('/configuration-items', async (req, res, next) => {
  try {
    const [rows] = await pool.query('SELECT * FROM configuration_items ORDER BY name');
    res.json({ configurationItems: rows });
  } catch (e) { next(e); }
});

assetsRouter.post('/configuration-items', requireRole('admin'), async (req, res, next) => {
  try {
    const { name, type, ownerDeptCode, status } = req.body || {};
    const n = (name || '').trim();
    if (!n) throw httpError(400, 'name required');
    if (!CI_TYPES.includes(type)) throw httpError(400, 'invalid type');
    const st = CI_STATUSES.includes(status) ? status : 'active';

    const [ins] = await pool.query(
      'INSERT INTO configuration_items (name, type, owner_dept_code, status) VALUES (?,?,?,?)',
      [n, type, ownerDeptCode || null, st]);
    await audit(req.user.id, 'configuration_item', ins.insertId, 'created', null, { name: n, type }, req.ip);
    res.status(201).json({ id: ins.insertId });
  } catch (e) { next(e); }
});

assetsRouter.put('/configuration-items/:id', requireRole('admin'), async (req, res, next) => {
  try {
    const [[ci]] = await pool.query('SELECT * FROM configuration_items WHERE id = ?', [req.params.id]);
    if (!ci) throw httpError(404, 'configuration item not found');
    const { ownerDeptCode, status } = req.body || {};
    const next_ = {
      owner_dept_code: ownerDeptCode !== undefined ? (ownerDeptCode || null) : ci.owner_dept_code,
      status: CI_STATUSES.includes(status) ? status : ci.status,
    };
    await pool.query('UPDATE configuration_items SET owner_dept_code=?, status=? WHERE id = ?',
      [next_.owner_dept_code, next_.status, ci.id]);
    await audit(req.user.id, 'configuration_item', ci.id, 'updated', { status: ci.status }, { status: next_.status }, req.ip);
    res.json({ ok: true });
  } catch (e) { next(e); }
});
