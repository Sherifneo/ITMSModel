// One-off: generates 6 months of realistic historical rota duty data
// (most recent 6 calendar months, ending with the current month) for
// Nursing (ONSD) and Medical Affairs (EMED), using real workforce_employees
// rows only — no synthetic staff. Each employee gets a randomized mix of
// 12-hour Day/Night shifts across roughly 4-5 duty days per week, not
// every day, so it reads as a real rotating roster rather than everyone
// working every single day.
//
// Idempotent: skips any (personnel_number, rota_date) combination that
// already has a scheduled assignment — safe to re-run, and won't
// duplicate or conflict with the existing June/July 2026 pattern/coverage
// demo data (migration 029) or anything a supervisor has since entered
// by hand.
//
// Run from backend/ with the deployed env in place:
//   node seed-rota-history.js
//
// Parameterized SQL only (hard rule). No PHI — duty rows carry only
// personnel_number, duty type, time span, and location.
import { pool, tx } from './src/db.js';

const DEPTS = ['ONSD', 'EMED'];
const DUTY_DAY = { code: 'DAY_12', nameEn: 'Day (12h)', nameAr: 'نهاري (١٢ ساعة)', color: '#0a84ff', start: '07:00:00', end: '19:00:00' };
const DUTY_NIGHT = { code: 'NIGHT_12', nameEn: 'Night (12h)', nameAr: 'ليلي (١٢ ساعة)', color: '#5e5ce6', start: '19:00:00', end: '07:00:00' };

function pad(n) { return String(n).padStart(2, '0'); }
function isoDate(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function addDays(d, n) { const c = new Date(d); c.setDate(c.getDate() + n); return c; }

// Ensure the two 12h duty types exist (INSERT IGNORE, matching the
// convention already used to seed MORNING/EVENING/NIGHT in migration 027).
async function ensureDutyTypes(conn) {
  for (const d of [DUTY_DAY, DUTY_NIGHT]) {
    await conn.query(
      `INSERT IGNORE INTO rota_duty_types (code, name_en, name_ar, color, default_start_time, default_end_time)
       VALUES (?,?,?,?,?,?)`,
      [d.code, d.nameEn, d.nameAr, d.color, d.start, d.end]);
  }
  const [rows] = await conn.query(
    'SELECT id, code FROM rota_duty_types WHERE code IN (?, ?)', [DUTY_DAY.code, DUTY_NIGHT.code]);
  const byCode = Object.fromEntries(rows.map((r) => [r.code, r.id]));
  return { dayId: byCode[DUTY_DAY.code], nightId: byCode[DUTY_NIGHT.code] };
}

async function ensureRotaMonth(conn, { year, month, deptCode, adminUserId }) {
  const [[existing]] = await conn.query(
    'SELECT id FROM rota_months WHERE year = ? AND month = ? AND dept_code = ? AND section_code IS NULL',
    [year, month, deptCode]);
  if (existing) return existing.id;
  const [ins] = await conn.query(
    'INSERT INTO rota_months (year, month, dept_code, section_code, status, created_by, published_at) VALUES (?,?,?,NULL,\'published\',?,NOW())',
    [year, month, deptCode, adminUserId]);
  return ins.insertId;
}

// Simple seeded PRNG so re-running with the same inputs is reproducible
// (not a security concern here — this is demo data, not auth).
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function main() {
  const [[admin]] = await pool.query("SELECT id FROM users WHERE role = 'admin' ORDER BY id LIMIT 1");
  if (!admin) throw new Error('no admin user found to attribute this seed to');

  const { dayId, nightId } = await (async () => {
    const conn = await pool.getConnection();
    try { return await ensureDutyTypes(conn); } finally { conn.release(); }
  })();

  const [locations] = await pool.query(
    "SELECT id, dept_code FROM rota_locations WHERE dept_code IN ('ONSD','EMED')");
  const locsByDept = { ONSD: locations.filter((l) => l.dept_code === 'ONSD').map((l) => l.id), EMED: locations.filter((l) => l.dept_code === 'EMED').map((l) => l.id) };

  const today = new Date();
  const rangeStart = new Date(today.getFullYear(), today.getMonth() - 5, 1); // 6 calendar months back, 1st of that month
  const totalDays = Math.round((today - rangeStart) / 86400000) + 1;

  let totalInserted = 0;

  for (const deptCode of DEPTS) {
    const [employees] = await pool.query(
      'SELECT personnel_number FROM workforce_employees WHERE department_code = ? ORDER BY personnel_number', [deptCode]);
    if (!employees.length) { console.log(`skip   ${deptCode}: no employees found`); continue; }

    // Existing scheduled duties in range, so we never double-book a day
    // already covered by the pattern/coverage demo (029) or manual entry.
    const [existingRows] = await pool.query(
      `SELECT personnel_number, rota_date FROM rota_assignments
       WHERE status = 'scheduled' AND personnel_number IN (?) AND rota_date >= ? AND rota_date <= ?`,
      [employees.map((e) => e.personnel_number), isoDate(rangeStart), isoDate(today)]);
    const occupied = new Set(existingRows.map((r) => `${r.personnel_number}_${r.rota_date.toISOString().slice(0, 10)}`));

    // Pre-create every month's rota_months row for this department up front.
    const monthIdByYm = new Map();
    for (let i = 0; i < 6; i++) {
      const d = new Date(rangeStart); d.setMonth(d.getMonth() + i);
      const key = `${d.getFullYear()}-${d.getMonth() + 1}`;
      const id = await ensureRotaMonth(pool, { year: d.getFullYear(), month: d.getMonth() + 1, deptCode, adminUserId: admin.id });
      monthIdByYm.set(key, id);
    }

    const locs = locsByDept[deptCode];
    let deptInserted = 0;
    // Batched multi-row INSERTs (not one query per duty) -- with ~30k+
    // rows expected for the larger department, one query per row would
    // be prohibitively slow over a remote DB connection.
    const BATCH_SIZE = 500;
    let batch = [];
    const flushBatch = async (conn) => {
      if (!batch.length) return;
      const placeholders = batch.map(() => '(?,?,?,?,?,?,12.00,?,?)').join(',');
      const params = batch.flatMap((r) => [r.monthId, r.pn, r.dutyTypeId, r.locationId, r.startDatetime, r.endDatetime, r.rotaDate, admin.id]);
      await conn.query(
        `INSERT INTO rota_assignments (rota_month_id, personnel_number, duty_type_id, location_id,
           start_datetime, end_datetime, scheduled_hours, rota_date, allocated_by) VALUES ${placeholders}`,
        params);
      batch = [];
    };

    await tx(async (conn) => {
      for (const emp of employees) {
        const rng = mulberry32(hashCode(`${deptCode}:${emp.personnel_number}`));
        // Each employee gets a stable per-employee day-shift/night-shift
        // bias so their 6-month history reads as one person's rotation,
        // not pure noise (e.g. someone who's mostly on nights).
        const nightBias = rng();
        // Tracks the end of this employee's most recently scheduled duty
        // (across this run) so a night shift's overnight span can never
        // overlap the following day's duty — occupied/rota_date alone
        // isn't enough since a night shift's end_datetime falls on the
        // NEXT calendar date, not its own start date.
        let lastEnd = null;

        for (let i = 0; i < totalDays; i++) {
          const date = addDays(rangeStart, i);
          const key = `${emp.personnel_number}_${isoDate(date)}`;
          if (occupied.has(key)) continue;

          // ~65% of days are duty days (roughly 4-5 per 7), the rest are
          // days off, matching a realistic rotating roster.
          if (rng() > 0.65) continue;

          const isNight = rng() < nightBias;
          const dutyTypeId = isNight ? nightId : dayId;
          const startTime = isNight ? DUTY_NIGHT.start : DUTY_DAY.start;
          const endTime = isNight ? DUTY_NIGHT.end : DUTY_DAY.end;
          const endDate = isNight ? addDays(date, 1) : date;
          const startDatetime = `${isoDate(date)} ${startTime}`;
          const endDatetime = `${isoDate(endDate)} ${endTime}`;

          // Guard against overlapping the tail of a previous night shift
          // (e.g. yesterday's night duty ends 07:00 today, today's day
          // duty would start 07:00 today -- adjacent, not overlapping,
          // so allow equal boundaries but reject a strict overlap).
          if (lastEnd && new Date(startDatetime) < lastEnd) continue;

          const locationId = locs.length ? locs[Math.floor(rng() * locs.length)] : null;
          const ymKey = `${date.getFullYear()}-${date.getMonth() + 1}`;
          const monthId = monthIdByYm.get(ymKey);

          batch.push({
            monthId, pn: emp.personnel_number, dutyTypeId, locationId,
            startDatetime, endDatetime, rotaDate: isoDate(date),
          });
          if (batch.length >= BATCH_SIZE) await flushBatch(conn);

          deptInserted += 1;
          occupied.add(key);
          if (isNight) occupied.add(`${emp.personnel_number}_${isoDate(endDate)}`); // block the spillover day too
          lastEnd = new Date(endDatetime);
        }
      }
      await flushBatch(conn);
    });

    console.log(`apply  ${deptCode}: ${employees.length} employees, ${deptInserted} duties inserted`);
    totalInserted += deptInserted;
  }

  console.log(`done. total duties inserted: ${totalInserted}`);
  await pool.end();
}

function hashCode(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) { h = (Math.imul(31, h) + str.charCodeAt(i)) | 0; }
  return h;
}

main().catch((e) => { console.error(e); process.exit(1); });
