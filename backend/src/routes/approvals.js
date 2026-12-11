import { Router } from 'express';
import { pool, tx } from '../db.js';
import { requireAuth, audit, notify, httpError } from '../middleware.js';
import { applyAssignmentChange } from './rota.js';

export const approvalsRouter = Router();
approvalsRouter.use(requireAuth);

approvalsRouter.get('/', async (req, res, next) => {
  try {
    const mineOnly = req.user.role !== 'admin';
    const [rows] = await pool.query(
      `SELECT a.*, u.name_en AS requester_name,
         (SELECT COUNT(*) FROM approvals a2 WHERE a2.kind = a.kind AND a2.entity_id = a.entity_id) AS total_steps
       FROM approvals a JOIN users u ON u.id = a.requested_by
       WHERE a.state = 'pending'${mineOnly ? ' AND a.approver_id = ?' : ''} ORDER BY a.created_at`,
      mineOnly ? [req.user.id] : []);
    res.json({ approvals: rows });
  } catch (e) { next(e); }
});

approvalsRouter.post('/:id/decide', async (req, res, next) => {
  try {
    const { approve, reason } = req.body || {};
    if (!approve && !reason?.trim()) throw httpError(400, 'rejection requires a reason');
    const [[ap]] = await pool.query("SELECT * FROM approvals WHERE id = ? AND state = 'pending'", [req.params.id]);
    if (!ap) throw httpError(404, 'approval not found or already decided');
    if (ap.approver_id !== req.user.id && req.user.role !== 'admin') throw httpError(403, 'not your approval');

    await tx(async (conn) => {
      await conn.query('UPDATE approvals SET state = ?, reason = ?, decided_at = NOW() WHERE id = ?',
        [approve ? 'approved' : 'rejected', reason?.trim() || null, ap.id]);

      if (ap.kind === 'ticket') {
        const [[ticket]] = await conn.query('SELECT * FROM tickets WHERE id = ?', [ap.entity_id]);

        // Sequential guard: an earlier step must be decided before a later
        // one is actionable. The UI never surfaces a not-yet-active step,
        // but the route defends itself directly.
        const [[blocker]] = await conn.query(
          "SELECT id FROM approvals WHERE kind = 'ticket' AND entity_id = ? AND sequence_order < ? AND state = 'pending'",
          [ap.entity_id, ap.sequence_order]);
        if (blocker) throw httpError(400, 'an earlier approval step is still pending');

        if (approve) {
          const [[nextStep]] = await conn.query(
            "SELECT id, approver_id FROM approvals WHERE kind = 'ticket' AND entity_id = ? AND sequence_order > ? AND state = 'pending' ORDER BY sequence_order LIMIT 1",
            [ap.entity_id, ap.sequence_order]);
          if (nextStep) {
            // Not the last step: leave the ticket pending, notify only the
            // next approver — no premature "approved" notice to the
            // requester until the whole chain clears.
            await notify(nextStep.approver_id, `Approval needed: ${ticket.number}`, `الموافقة مطلوبة: ${ticket.number}`);
          } else {
            const [[agent]] = await conn.query(
              `SELECT u.id FROM users u
               LEFT JOIN tickets t ON t.assignee_id = u.id AND t.status NOT IN ('resolved','closed')
               WHERE u.role = 'agent' AND u.section_code = ? AND u.active = 1
               GROUP BY u.id ORDER BY COUNT(t.id) ASC, u.id ASC LIMIT 1`, [ticket.section_code]);
            await conn.query("UPDATE tickets SET status = 'new', assignee_id = ? WHERE id = ?", [agent?.id ?? null, ticket.id]);
            if (agent) await notify(agent.id, `New ticket assigned: ${ticket.number}`, `تذكرة جديدة مسندة: ${ticket.number}`);
            await notify(ticket.requester_id, `${ticket.number} approved`, `${ticket.number} تمت الموافقة عليها`);
          }
        } else {
          await conn.query("UPDATE tickets SET status = 'closed', closed_at = NOW() WHERE id = ?", [ticket.id]);
          // Close out any later steps so they don't linger as phantom
          // actionable items on a ticket that's already dead.
          await conn.query(
            "UPDATE approvals SET state = 'rejected', reason = 'chain terminated: earlier step rejected', decided_at = NOW() WHERE kind = 'ticket' AND entity_id = ? AND sequence_order > ? AND state = 'pending'",
            [ap.entity_id, ap.sequence_order]);
          await notify(ticket.requester_id, `${ticket.number} rejected`, `${ticket.number} رُفضت`);
        }
        await conn.query('INSERT INTO ticket_history (ticket_id, actor_id, event, detail) VALUES (?,?,?,?)',
          [ticket.id, req.user.id, approve ? 'approved' : 'rejected', reason || null]);
      }

      if (ap.kind === 'reassignment' && approve) {
        const [[ticket]] = await conn.query('SELECT * FROM tickets WHERE id = ?', [ap.entity_id]);
        await conn.query('UPDATE tickets SET assignee_id = ? WHERE id = ?', [ap.requested_by, ticket.id]);
        await conn.query('INSERT INTO ticket_history (ticket_id, actor_id, event) VALUES (?,?,?)',
          [ticket.id, req.user.id, 'reassigned']);
        await notify(ap.requested_by, `Handover of ${ticket.number} approved`, `تمت الموافقة على نقل ${ticket.number}`);
      }

      if (ap.kind === 'task_review' && approve) {
        await conn.query(
          "UPDATE project_tasks SET col = 'done', approved_by = ?, approved_at = NOW() WHERE id = ? AND col = 'review'",
          [req.user.id, ap.entity_id]);
      }

      if (ap.kind === 'dept_claim') {
        const [[ticket]] = await conn.query('SELECT * FROM tickets WHERE id = ?', [ap.entity_id]);
        if (approve) {
          const [[section]] = await conn.query('SELECT dept_code FROM sections WHERE code = ?', [ap.target_section_code]);
          await conn.query(
            "UPDATE tickets SET section_code = ?, dept_code = ?, assignee_id = ?, status = IF(status = 'new', 'triage', status) WHERE id = ?",
            [ap.target_section_code, section.dept_code, ap.requested_by, ticket.id]);
          await conn.query('INSERT INTO ticket_history (ticket_id, actor_id, event, detail) VALUES (?,?,?,?)',
            [ticket.id, req.user.id, 'claim_approved', `${ticket.section_code} → ${ap.target_section_code}`]);
          await notify(ap.requested_by, `Claim of ${ticket.number} approved`, `تمت الموافقة على طلب نقل ${ticket.number}`);
        } else {
          await conn.query('INSERT INTO ticket_history (ticket_id, actor_id, event, detail) VALUES (?,?,?,?)',
            [ticket.id, req.user.id, 'claim_rejected', reason || null]);
          await notify(ap.requested_by, `Claim of ${ticket.number} rejected`, `رُفض طلب نقل ${ticket.number}`);
        }
      }

      if (ap.kind === 'rota_edit') {
        const [[assignment]] = await conn.query('SELECT * FROM rota_assignments WHERE id = ?', [ap.entity_id]);
        const payload = typeof ap.payload === 'string' ? JSON.parse(ap.payload) : ap.payload;
        if (approve && assignment && payload) {
          await applyAssignmentChange(conn, assignment, payload);
        }
        // Reject: the duty stays exactly as it was -- that's the point of
        // gating. Nothing to undo since nothing was ever applied.
        await notify(ap.requested_by,
          `Rota edit ${approve ? 'approved' : 'rejected'} (duty #${ap.entity_id})`,
          `${approve ? 'تمت الموافقة على' : 'رُفض'} تعديل المناوبة (#${ap.entity_id})`);
      }

      if (ap.kind === 'change_request') {
        const [[cr]] = await conn.query(
          `SELECT cr.*, p.name_en AS project_name_en, p.name_ar AS project_name_ar
           FROM project_change_requests cr JOIN projects p ON p.id = cr.project_id WHERE cr.id = ?`, [ap.entity_id]);
        await conn.query("UPDATE project_change_requests SET status = ? WHERE id = ?",
          [approve ? 'approved' : 'rejected', cr.id]);
        await notify(cr.requested_by,
          `Change request "${cr.title}" was ${approve ? 'approved' : 'rejected'} (${cr.project_name_en})`,
          `${approve ? 'تمت الموافقة على' : 'رُفض'} طلب التغيير «${cr.title}» (${cr.project_name_ar})`);
      }
    });

    await audit(req.user.id, 'approval', ap.id, approve ? 'approved' : 'rejected', 'pending', reason || null, req.ip);
    res.json({ ok: true });
  } catch (e) { next(e); }
});
