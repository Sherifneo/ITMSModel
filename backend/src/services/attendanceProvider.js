// Attendance source boundary, mirroring the Workforce sync boundary
// (../services/d365Workforce.js) -- a real time-and-attendance system
// (e.g. D365) becomes a second implementation of the same shape later,
// without changing how routes/rota.js or the frontend consume it.
//
// Demo behavior: attendance is recorded directly via
// POST /rota/attendance (manual entry), then read back through
// recordAttendance/getAttendanceForMonth below -- there is no external
// system to poll in this pass.
import { pool } from '../db.js';

export async function recordAttendance(conn, { personnelNumber, rotaAssignmentId, checkIn, checkOut, source = 'demo', externalReference = null }) {
  const actualHours = checkIn && checkOut
    ? Math.round(((new Date(checkOut) - new Date(checkIn)) / 3600000) * 100) / 100
    : null;
  const [ins] = await (conn || pool).query(
    `INSERT INTO rota_attendance (personnel_number, rota_assignment_id, check_in, check_out, actual_hours, source, external_reference)
     VALUES (?,?,?,?,?,?,?)`,
    [personnelNumber, rotaAssignmentId || null, checkIn || null, checkOut || null, actualHours, source, externalReference]);
  return { id: ins.insertId, actualHours };
}

export async function getAttendanceForMonth(rotaMonthId) {
  const [rows] = await pool.query(
    `SELECT att.* FROM rota_attendance att
     JOIN rota_assignments a ON a.id = att.rota_assignment_id
     WHERE a.rota_month_id = ?`, [rotaMonthId]);
  return rows;
}

// Not implemented in this pass -- intentionally left as a documented
// boundary so a real D365/HR time-clock integration has an obvious
// future home to call into. Do not wire this into any route until real
// connectivity exists.
export async function syncFromD365Attendance() {
  throw new Error(
    'D365 attendance sync is not yet implemented -- attendance is entered manually via POST /rota/attendance in this pass.');
}
