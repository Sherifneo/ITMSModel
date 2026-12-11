// One-off: insert three EITD demo projects (Eservice, HIS, Network) with real
// milestone timelines, so the timeline/board views have realistic content to
// demo against. Run from backend/ with the deployed env in place:
//
//   node seed-demo-projects.js
//
// Idempotent: keyed on projects.code, so re-running skips projects that already
// exist rather than duplicating them. Parameterized SQL only (hard rule).
// NO PHI anywhere — these are infrastructure/application projects only.
import { pool } from './src/db.js';

// Dates are generated relative to run time so the timeline always spans real
// past / near-term / future work no matter when the script is executed.
const day = 86400e3;
const iso = (n) => new Date(Date.now() + n * day).toISOString().slice(0, 10);

const DEMO = [
  {
    code: 'SBAHC-DEMO-ESRV',
    nameEn: 'Eservice Portal — Staff Self-Service',
    nameAr: 'بوابة الخدمات الإلكترونية — الخدمة الذاتية للموظفين',
    description: 'Unified staff self-service portal: single sign-on, request submission, and status tracking across ICT and HR services.',
    program: 'eservice',
    ownerId: 7,                 // Rahul — Project Manager (EITD/ERP)
    stakeholder: 'People Experience (PEXD)',
    priority: 'high',
    completion: 45,
    plannedStart: iso(-120),
    plannedEnd: iso(150),
    milestones: [
      { en: 'Requirements sign-off', ar: 'اعتماد المتطلبات', date: iso(-95), st: 'done' },
      { en: 'SSO integration complete', ar: 'اكتمال ربط الدخول الموحد', date: iso(-40), st: 'done' },
      { en: 'Service catalog build', ar: 'بناء دليل الخدمات', date: iso(12), st: 'risk' },
      { en: 'Pilot with two departments', ar: 'التجربة مع إدارتين', date: iso(60), st: 'pending' },
      { en: 'Go-live', ar: 'الإطلاق', date: iso(140), st: 'pending' },
    ],
  },
  {
    code: 'SBAHC-DEMO-HIS',
    nameEn: 'HIS Upgrade — Clinical Modules Release',
    nameAr: 'ترقية نظام المعلومات الصحية — إصدار الوحدات السريرية',
    description: 'Version upgrade of the hospital information system: order sets, results routing, and reporting modules, with parallel-run validation.',
    program: 'his',
    ownerId: 9,                 // Naveen Pillai — System Analyst III (EITD/HIS)
    stakeholder: 'Medical Affairs (EMED)',
    priority: 'critical',
    completion: 30,
    plannedStart: iso(-70),
    plannedEnd: iso(200),
    milestones: [
      { en: 'Vendor upgrade plan approved', ar: 'اعتماد خطة الترقية من المورد', date: iso(-55), st: 'done' },
      { en: 'Test environment provisioned', ar: 'تجهيز بيئة الاختبار', date: iso(-18), st: 'done' },
      { en: 'Integration regression testing', ar: 'اختبار التكامل الانحداري', date: iso(20), st: 'risk' },
      { en: 'Parallel run', ar: 'التشغيل المتوازي', date: iso(95), st: 'pending' },
      { en: 'Production cutover', ar: 'التحول إلى بيئة الإنتاج', date: iso(185), st: 'pending' },
    ],
  },
  {
    code: 'SBAHC-DEMO-NET',
    nameEn: 'Network Refresh — Core & Wireless',
    nameAr: 'تحديث الشبكة — النواة والشبكة اللاسلكية',
    description: 'Replacement of core switching and wireless access points across the main towers, including redundancy and segmentation rework.',
    program: 'network',
    ownerId: 5,                 // Harish Rao — Network Engineer (EITD/NET)
    stakeholder: 'Projects & Facility Management (OSPR)',
    priority: 'high',
    completion: 62,
    plannedStart: iso(-160),
    plannedEnd: iso(90),
    milestones: [
      { en: 'Site survey complete', ar: 'اكتمال المسح الميداني', date: iso(-140), st: 'done' },
      { en: 'Core switches delivered', ar: 'تسليم مبدلات النواة', date: iso(-75), st: 'done' },
      { en: 'Tower A wireless cutover', ar: 'تحويل الشبكة اللاسلكية — البرج أ', date: iso(-10), st: 'done' },
      { en: 'Tower B wireless cutover', ar: 'تحويل الشبكة اللاسلكية — البرج ب', date: iso(8), st: 'risk' },
      { en: 'Segmentation & handover', ar: 'التقسيم والتسليم', date: iso(80), st: 'pending' },
    ],
  },
];

let created = 0;
let skipped = 0;

for (const p of DEMO) {
  const [[existing]] = await pool.query('SELECT id FROM projects WHERE code = ?', [p.code]);
  if (existing) {
    console.log(`skip   ${p.code} — already present (id ${existing.id})`);
    skipped += 1;
    continue;
  }
  // Owner must be a real, active account — fail loudly rather than inserting a
  // project pointing at a missing user.
  const [[owner]] = await pool.query('SELECT id FROM users WHERE id = ? AND active = 1', [p.ownerId]);
  if (!owner) throw new Error(`${p.code}: owner user id ${p.ownerId} not found or inactive`);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [ins] = await conn.query(
      `INSERT INTO projects (code, name_en, name_ar, description, dept_code, program, owner_id,
         stakeholder, status, completion, priority, planned_start, planned_end)
       VALUES (?,?,?,?, 'EITD', ?,?,?, 'in_progress', ?,?,?,?)`,
      [p.code, p.nameEn, p.nameAr, p.description, p.program, owner.id,
        p.stakeholder, p.completion, p.priority, p.plannedStart, p.plannedEnd]);
    for (const m of p.milestones) {
      await conn.query(
        'INSERT INTO project_milestones (project_id, name_en, name_ar, planned_date, status) VALUES (?,?,?,?,?)',
        [ins.insertId, m.en, m.ar, m.date, m.st]);
    }
    await conn.commit();
    console.log(`create ${p.code} — id ${ins.insertId}, ${p.milestones.length} milestones`);
    created += 1;
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

console.log(`done: ${created} created, ${skipped} skipped`);
await pool.end();
