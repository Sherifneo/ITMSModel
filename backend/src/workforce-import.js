// Workforce import core: reads the current manual HR-export source
// (SBAHC Workforce.csv, a real HR export with no manager/reporting-line
// data) and loads it into workforce_employees. This is real HR data, not
// demo seed data — kept separate from seed.js's demo-reset flow.
//
// Idempotency strategy: personnel_number is fully unique in this source
// (verified during planning — unlike the earlier D365 sample file, which
// legitimately had duplicate rows per employee). Still a full-refresh
// import (TRUNCATE + reinsert) rather than per-row upsert, for
// simplicity and consistency with the existing pattern.
//
// Deliberately no top-level await anywhere in this module — it's
// imported by src/routes/workforce.js, which app.js loads at boot. A
// module with top-level await anywhere in its import graph cannot be
// require()'d, and Hostinger/Passenger's loader does require() the app
// entry point (ERR_REQUIRE_ASYNC_MODULE). csv-parse/sync is used
// specifically because it's a synchronous, CommonJS-safe API — never
// switch to the streaming/async csv-parse API here. The CLI entry point
// with its own top-level await lives only in the separate,
// never-imported-by-app.js import-workforce.js script.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'csv-parse/sync';

const repoRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const sourcePath = path.join(repoRoot, 'SBAHC Workforce.csv');

const COLUMN_MAP = {
  'PersonnelNumber-DT': 'personnel_number',
  'NameEN-DT': 'name_english',
  'NameAr-DT': 'name_arabic',
  'Gender-ED': 'gender',
  'Department-ED': 'department_code',
  'Department Name-EP': 'department_name',
  'CostCenter-DT': 'cost_center',
  'BirthDate -ED': 'birth_date',
  'Education-ED': 'education',
  'IdentificationTypeId-ID': 'identification_type',
  'IdentificationNumber-ID': 'identification_number',
  'MSR Employee Group V2': 'employee_group',
  'EmplGroup-ED': 'empl_group',
  'CalendarId-ED': 'calendar_id',
};

export async function importWorkforce(conn, { triggeredBy = null, source = 'local_file' } = {}) {
  const startedAt = new Date();

  let raw;
  try {
    raw = await readFile(sourcePath, 'utf8');
  } catch {
    throw new Error(`SBAHC Workforce.csv could not be accessed (expected at ${sourcePath})`);
  }

  let records;
  try {
    records = parse(raw, { columns: true, bom: true, skip_empty_lines: true });
  } catch (e) {
    throw new Error(`SBAHC Workforce.csv is not valid CSV: ${e.message}`);
  }

  await conn.query('TRUNCATE TABLE workforce_employees');

  let inserted = 0;
  let skipped = 0;
  let blankDepartment = 0;
  const personnelNumbers = new Set();
  for (const rec of records) {
    const row = {};
    for (const [srcCol, field] of Object.entries(COLUMN_MAP)) {
      const v = rec[srcCol];
      row[field] = v != null && v.trim() !== '' ? v.trim() : null;
    }
    // Only PersonnelNumber is required to make a row addressable — every
    // other field legitimately blank for some rows (contractor/vendor
    // rows, incomplete HR records) and must still be imported as-is.
    if (!row.personnel_number) { skipped += 1; continue; }
    personnelNumbers.add(row.personnel_number);
    if (!row.department_code) blankDepartment += 1;
    await conn.query(
      `INSERT INTO workforce_employees
         (personnel_number, name_english, name_arabic, gender, department_code, department_name,
          cost_center, birth_date, education, identification_type, identification_number,
          employee_group, empl_group, calendar_id)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [row.personnel_number, row.name_english || '', row.name_arabic || '', row.gender,
        row.department_code, row.department_name, row.cost_center, row.birth_date, row.education,
        row.identification_type, row.identification_number, row.employee_group, row.empl_group,
        row.calendar_id]);
    inserted += 1;
  }

  const finishedAt = new Date();
  await conn.query(
    'INSERT INTO workforce_sync_log (source, row_count, triggered_by, started_at, finished_at) VALUES (?,?,?,?,?)',
    [source, inserted, triggeredBy, startedAt, finishedAt]);

  return {
    sourceRowCount: records.length,
    inserted,
    skipped,
    distinctPersonnelNumbers: personnelNumbers.size,
    blankDepartment,
    startedAt,
    finishedAt,
  };
}
