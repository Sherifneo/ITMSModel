// Shared Workforce resolution helpers. The one place PMTS workflow code
// resolves employee identity against Workforce data.
//
// Workforce v2 (SBAHC Workforce.csv) has no manager/reporting-line
// column, so there is no manager-resolution helper here — the earlier
// resolveManagerEmployee()/findDirectReports() were removed along with
// the source data they depended on. Do not re-add them without a source
// that actually supplies a reporting line.
import { pool } from './db.js';

export async function findEmployeeByPersonnelNumber(personnelNumber) {
  if (!personnelNumber) return null;
  const [[row]] = await pool.query(
    'SELECT * FROM workforce_employees WHERE personnel_number = ? LIMIT 1',
    [personnelNumber]);
  return row || null;
}

export async function findPmtsUserForEmployee(personnelNumber) {
  if (!personnelNumber) return null;
  const [[row]] = await pool.query(
    'SELECT * FROM users WHERE personnel_number = ? AND active = 1 LIMIT 1',
    [personnelNumber]);
  return row || null;
}

// The one authoritative chain-builder — used by BOTH ticket creation
// (POST /tickets) and the read-only approval-preview endpoint
// (GET /tickets/approval-preview), so the preview shown to a requester can
// never drift from what actually gets created.
//
// Workforce v2 has no manager/reporting-line data, so the chain is built
// entirely from admin-configured approval_chain_steps for the
// subcategory — no automatic "requester's manager" step is inserted.
export async function buildTicketApprovalChain({ subcategoryCode }) {
  const [configuredSteps] = await pool.query(
    'SELECT step_order, dept_code, approver_user_id FROM approval_chain_steps WHERE subcategory_code = ? ORDER BY step_order',
    [subcategoryCode]);
  const chain = configuredSteps.map((s) => (
    { sequence_order: s.step_order, approver_id: s.approver_user_id, dept_code: s.dept_code }));

  return { chain, needsApproval: chain.length > 0 };
}
