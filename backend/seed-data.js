// Seed data for the demo. The shapes below are the contract for the future
// Express/MySQL backend — keep them stable. NO patient data anywhere (hard rule).

const h = (n) => new Date(Date.now() + n * 3600e3).toISOString(); // n hours from now
const d = (n) => new Date(Date.now() + n * 86400e3).toISOString();

// ---------------------------------------------------------------- departments
export const DEPARTMENTS = [
  { code: 'EECO', en: 'Chief Executive Office', ar: 'مكتب الرئيس التنفيذي' },
  { code: 'EDO',  en: 'Executive Director Office', ar: 'مكتب المدير التنفيذي' },
  { code: 'EMED', en: 'Medical Affairs', ar: 'الشؤون الطبية' },
  { code: 'ONSD', en: 'Nursing Services', ar: 'الخدمات التمريضية' },
  { code: 'RPS',  en: 'Rehab Program & Services', ar: 'برامج وخدمات التأهيل' },
  { code: 'PROD', en: 'Prosthetics & Orthotics', ar: 'الأطراف الاصطناعية والأجهزة التعويضية' },
  { code: 'OREH', en: 'Advanced Surgical Center', ar: 'مركز الجراحة المتقدمة' },
  { code: 'SCMC', en: 'Sultan City Medical Center', ar: 'مركز مدينة سلطان الطبي' },
  { code: 'SADC', en: 'Sultan Day Care Center', ar: 'مركز سلطان للرعاية النهارية' },
  { code: 'RRCD', en: 'Residential Rehabilitation Center', ar: 'مركز التأهيل الإيوائي' },
  { code: 'HHCD', en: 'Home Health Care', ar: 'الرعاية الصحية المنزلية' },
  { code: 'EITD', en: 'Information & Communication Technology', ar: 'تقنية المعلومات والاتصالات' },
  { code: 'OSPR', en: 'Projects & Facility Management', ar: 'المشاريع وإدارة المرافق' },
  { code: 'OSCM', en: 'Supply Chain Management', ar: 'إدارة سلسلة الإمداد' },
  { code: 'ESCD', en: 'Safety & Security', ar: 'السلامة والأمن' },
  { code: 'EHRD', en: 'Human Capital Management', ar: 'إدارة رأس المال البشري' },
  { code: 'PEXD', en: 'People Experience', ar: 'تجربة الموظفين' },
  { code: 'EFIN', en: 'Finance', ar: 'المالية' },
  { code: 'RCMD', en: 'Revenue Cycle Management', ar: 'إدارة دورة الإيرادات' },
  { code: 'PTF',  en: 'Patient Treatment Fund', ar: 'صندوق علاج المرضى' },
  { code: 'OPNT', en: 'Patient Affairs', ar: 'شؤون المرضى' },
  { code: 'OPED', en: 'Patient Experience', ar: 'تجربة المريض' },
  { code: 'EQMD', en: 'Quality Management', ar: 'إدارة الجودة' },
  { code: 'OEDU', en: 'Education & Staff Development', ar: 'التعليم وتطوير الموظفين' },
  { code: 'RSCD', en: 'Research & Scientific Center', ar: 'مركز الأبحاث والمركز العلمي' },
  { code: 'EBUS', en: 'Corporate Development', ar: 'التطوير المؤسسي' },
  { code: 'SPMO', en: 'Strategy & Project Management Office', ar: 'مكتب الاستراتيجية وإدارة المشاريع' },
  { code: 'SISC', en: 'SESC', ar: 'SESC' },
];

export const deptName = (code, lang) => {
  const dep = DEPARTMENTS.find((x) => x.code === code);
  return dep ? (lang === 'ar' ? dep.ar : dep.en) : code;
};

// ------------------------------------------------------------------- sections
// Third level of the org profile: department → section → user. Ticket routing
// and assignment control key off the section.
export const SECTIONS = [
  { code: 'ERP', dept: 'EITD', en: 'ERP & Business Applications', ar: 'أنظمة تخطيط الموارد وتطبيقات الأعمال' },
  { code: 'HIS', dept: 'EITD', en: 'Health Information Systems', ar: 'أنظمة المعلومات الصحية' },
  { code: 'NET', dept: 'EITD', en: 'Network & Infrastructure', ar: 'الشبكات والبنية التحتية' },
  { code: 'HD',  dept: 'EITD', en: 'Helpdesk & End-User Support', ar: 'مكتب المساعدة ودعم المستخدمين' },
  { code: 'ESV', dept: 'EITD', en: 'E-Services', ar: 'الخدمات الإلكترونية' },
  { code: 'SYSAD', dept: 'EITD', en: 'System Administration', ar: 'إدارة الأنظمة' },
  { code: 'APPDEV', dept: 'EITD', en: 'Application Development', ar: 'تطوير التطبيقات' },
  { code: 'ITGOV', dept: 'EITD', en: 'IT Governance & Compliance', ar: 'حوكمة وامتثال تقنية المعلومات' },
  { code: 'CYBER', dept: 'EITD', en: 'Cybersecurity', ar: 'الأمن السيبراني' },
  { code: 'OSPR_FM', dept: 'OSPR', en: 'Facility Management', ar: 'إدارة المرافق' },
  { code: 'OSCM_SC', dept: 'OSCM', en: 'Supply Chain', ar: 'سلسلة الإمداد' },
  { code: 'ESCD_SS', dept: 'ESCD', en: 'Safety & Security', ar: 'السلامة والأمن' },
  { code: 'EHRD_HR', dept: 'EHRD', en: 'HR Services', ar: 'خدمات الموارد البشرية' },

  // One general section per previously-user-less department, added solely
  // so each has a section_code an agent can hold — auto-assignment
  // requires role='agent' AND section_code=?, which a null section can
  // never satisfy. These are placeholder sections (single "General"
  // catch-all), not a real sub-department breakdown.
  { code: 'EECO_GEN', dept: 'EECO', en: 'General', ar: 'عام' },
  { code: 'EDO_GEN', dept: 'EDO', en: 'General', ar: 'عام' },
  { code: 'EMED_GEN', dept: 'EMED', en: 'General', ar: 'عام' },
  { code: 'PROD_GEN', dept: 'PROD', en: 'General', ar: 'عام' },
  { code: 'OREH_GEN', dept: 'OREH', en: 'General', ar: 'عام' },
  { code: 'SCMC_GEN', dept: 'SCMC', en: 'General', ar: 'عام' },
  { code: 'SADC_GEN', dept: 'SADC', en: 'General', ar: 'عام' },
  { code: 'RRCD_GEN', dept: 'RRCD', en: 'General', ar: 'عام' },
  { code: 'HHCD_GEN', dept: 'HHCD', en: 'General', ar: 'عام' },
  { code: 'PEXD_GEN', dept: 'PEXD', en: 'General', ar: 'عام' },
  { code: 'RCMD_GEN', dept: 'RCMD', en: 'General', ar: 'عام' },
  { code: 'PTF_GEN', dept: 'PTF', en: 'General', ar: 'عام' },
  { code: 'OPNT_GEN', dept: 'OPNT', en: 'General', ar: 'عام' },
  { code: 'OPED_GEN', dept: 'OPED', en: 'General', ar: 'عام' },
  { code: 'EQMD_GEN', dept: 'EQMD', en: 'General', ar: 'عام' },
  { code: 'OEDU_GEN', dept: 'OEDU', en: 'General', ar: 'عام' },
  { code: 'RSCD_GEN', dept: 'RSCD', en: 'General', ar: 'عام' },
  { code: 'EBUS_GEN', dept: 'EBUS', en: 'General', ar: 'عام' },
  { code: 'SISC_GEN', dept: 'SISC', en: 'General', ar: 'عام' },
];
export const sectionName = (code, lang) => {
  const s = SECTIONS.find((x) => x.code === code);
  return s ? (lang === 'ar' ? s.ar : s.en) : (code || '—');
};

// ---------------------------------------------------------------------- users
// seed.js's own independent copy of the seeded accounts — NOT re-synced from
// the frontend's USERS export, which became live/API-backed once the app was
// wired to the real backend. Keep this static: it is what actually gets
// inserted into the database, so it must not depend on runtime state.
export const USERS = [
  { id: 1, name: 'Admin Owner', ar: 'Admin Owner', email: 'admin.owner@example.com', role: 'admin', dept: 'EITD', section: 'ERP', title: { en: 'ERP Specialist', ar: 'أخصائي تخطيط موارد المؤسسات' }, personnelNumber: '6277' },
  // Dummy 4-digit personnel numbers (9xxx block, outside the real 2370–6551
  // HR range) for seeded non-ICT staff — no real HR record exists for them,
  // but their tickets/tasks are real requester/assignee references that
  // can't be reassigned without misattributing Nursing/Finance/Supply Chain
  // work to ICT staff, so the accounts stay, just flagged as placeholders.
  { id: 2, name: 'Vani Mishra', ar: 'Vani Mishra', email: 'vani.mishra101@example.com', role: 'dept_head', dept: 'ONSD', section: null, title: { en: 'Director of Nursing', ar: 'مديرة التمريض' }, personnelNumber: '9002' },
  { id: 3, name: 'Rahul Varma', ar: 'Rahul Varma', email: 'rahul.varma102@example.com', role: 'agent', dept: 'EITD', section: 'HD', title: { en: 'Helpdesk Agent', ar: 'موظف مكتب المساعدة' }, personnelNumber: '9003' },
  { id: 4, name: 'Priya Nair', ar: 'Priya Nair', email: 'priya.nair103@example.com', role: 'staff', dept: 'RPS', section: null, title: { en: 'Physiotherapist', ar: 'أخصائية علاج طبيعي' }, personnelNumber: '9004' },
  { id: 5, name: 'Arun Verma', ar: 'Arun Verma', email: 'arun.verma104@example.com', role: 'agent', dept: 'EITD', section: 'NET', title: { en: 'Network Engineer', ar: 'مهندس شبكات' }, personnelNumber: '9005' },
  { id: 6, name: 'Meena Joshi', ar: 'Meena Joshi', email: 'meena.joshi105@example.com', role: 'dept_head', dept: 'SPMO', section: null, title: { en: 'Head of PMO', ar: 'رئيسة مكتب إدارة المشاريع' }, personnelNumber: '9006' },
  { id: 7, name: 'Suresh Pandey', ar: 'Suresh Pandey', email: 'suresh.pandey106@example.com', role: 'section_manager', dept: 'EITD', section: 'ERP', title: { en: 'ERP Manager', ar: 'مدير تخطيط موارد المؤسسات' }, personnelNumber: '6065' },
  { id: 8, name: 'Lakshmi Thomas', ar: 'Lakshmi Thomas', email: 'lakshmi.thomas107@example.com', role: 'agent', dept: 'EITD', section: 'ERP', title: { en: 'System Analyst III', ar: 'محللة نظم أول' }, personnelNumber: '5601' },
  { id: 9, name: 'Vijay Pillai', ar: 'Vijay Pillai', email: 'vijay.pillai108@example.com', role: 'agent', dept: 'EITD', section: 'HIS', title: { en: 'System Analyst III', ar: 'محلل نظم أول' }, personnelNumber: '9009' },
  { id: 10, name: 'Anita Krishnan', ar: 'Anita Krishnan', email: 'anita.krishnan109@example.com', role: 'dept_head', dept: 'EFIN', section: null, title: { en: 'Finance Stakeholder', ar: 'ممثل الإدارة المالية' }, personnelNumber: '9010' },
  { id: 11, name: 'Karthik Raman', ar: 'Karthik Raman', email: 'karthik.raman110@example.com', role: 'dept_head', dept: 'OSCM', section: null, title: { en: 'Supply Chain Stakeholder', ar: 'ممثل سلسلة الإمداد' }, personnelNumber: '9011' },
  { id: 12, name: 'Divya Mehta', ar: 'Divya Mehta', email: 'divya.mehta111@example.com', role: 'dept_head', dept: 'EHRD', section: null, title: { en: 'HCM Stakeholder', ar: 'ممثلة إدارة رأس المال البشري' }, personnelNumber: '9012' },
  { id: 13, name: 'Ravi Reddy', ar: 'Ravi Reddy', email: 'ravi.reddy112@example.com', role: 'dept_head', dept: 'EITD', section: null, title: { en: 'Director of Information Technology', ar: 'مدير تقنية المعلومات' }, personnelNumber: '6096' },

  // ICT department roster, from the HR personnel export. Emails are
  // placeholders (dummy) matching the existing seeded-account
  // convention — real addresses come later via AD/Entra sync
  // (users.external_identity, reserved for that).
  { id: 14, name: 'Sunita Gupta', ar: 'Sunita Gupta', email: 'sunita.gupta113@example.com', role: 'staff', dept: 'EITD', section: null, title: { en: 'Talent Acquisition Officer III', ar: 'أخصائي استقطاب المواهب أول' }, personnelNumber: '2370' },
  { id: 15, name: 'Manoj Chandran', ar: 'Manoj Chandran', email: 'manoj.chandran114@example.com', role: 'agent', dept: 'EITD', section: 'HD', title: { en: 'IT Support Technician I', ar: 'فني دعم تقني أول' }, personnelNumber: '2473' },
  { id: 16, name: 'Kavitha Murthy', ar: 'Kavitha Murthy', email: 'kavitha.murthy115@example.com', role: 'agent', dept: 'EITD', section: 'HIS', title: { en: 'Senior HIS System Administrator', ar: 'مدير نظام معلومات صحي أول' }, personnelNumber: '2703' },
  { id: 17, name: 'Sanjay Kumar', ar: 'Sanjay Kumar', email: 'sanjay.kumar116@example.com', role: 'section_manager', dept: 'EITD', section: 'NET', title: { en: 'Network Section Manager', ar: 'مدير قسم الشبكات' }, personnelNumber: '2949' },
  { id: 18, name: 'Deepa Patel', ar: 'Deepa Patel', email: 'deepa.patel117@example.com', role: 'agent', dept: 'EITD', section: 'HD', title: { en: 'IT Support Technician I', ar: 'فني دعم تقني أول' }, personnelNumber: '3734' },
  { id: 19, name: 'Ganesh Desai', ar: 'Ganesh Desai', email: 'ganesh.desai118@example.com', role: 'section_manager', dept: 'EITD', section: 'SYSAD', title: { en: 'System Administrator I', ar: 'مدير نظم أول' }, personnelNumber: '4427' },
  { id: 20, name: 'Revathi Shetty', ar: 'Revathi Shetty', email: 'revathi.shetty119@example.com', role: 'agent', dept: 'EITD', section: 'HD', title: { en: 'Help Desk Technician I', ar: 'فني مكتب مساعدة أول' }, personnelNumber: '4827' },
  { id: 21, name: 'Ajay Sharma', ar: 'Ajay Sharma', email: 'ajay.sharma120@example.com', role: 'agent', dept: 'EITD', section: 'HD', title: { en: 'Help Desk Technician I', ar: 'فنية مكتب مساعدة أول' }, personnelNumber: '5127' },
  { id: 22, name: 'Pooja Rao', ar: 'Pooja Rao', email: 'pooja.rao121@example.com', role: 'dept_head', dept: 'EITD', section: null, title: { en: 'Associate Director of Information Technology', ar: 'مدير مساعد لتقنية المعلومات' }, personnelNumber: '5186' },
  { id: 23, name: 'Vikram Naidu', ar: 'Vikram Naidu', email: 'vikram.naidu122@example.com', role: 'section_manager', dept: 'EITD', section: 'ESV', title: { en: 'E-Services Section Manager', ar: 'مدير قسم الخدمات الإلكترونية' }, personnelNumber: '5563' },
  { id: 24, name: 'Nisha Hegde', ar: 'Nisha Hegde', email: 'nisha.hegde123@example.com', role: 'agent', dept: 'EITD', section: 'ERP', title: { en: 'Senior System Administrator', ar: 'مدير نظم أول' }, personnelNumber: '6318' },
  { id: 25, name: 'Ramesh Subramanian', ar: 'Ramesh Subramanian', email: 'ramesh.subramanian124@example.com', role: 'agent', dept: 'EITD', section: 'ERP', title: { en: 'Programmer/Developer', ar: 'مبرمج/مطور' }, personnelNumber: '6400' },
  { id: 26, name: 'Shobha Menon', ar: 'Shobha Menon', email: 'shobha.menon125@example.com', role: 'agent', dept: 'EITD', section: 'ERP', title: { en: 'Business Analyst II', ar: 'محللة أعمال ثانية' }, personnelNumber: '6459' },
  { id: 27, name: 'Naveen Das', ar: 'Naveen Das', email: 'naveen.das126@example.com', role: 'agent', dept: 'EITD', section: 'HD', title: { en: 'IT Support Technician III', ar: 'فني دعم تقني ثالث' }, personnelNumber: '6551' },

  // Placeholder staff for the 4 non-ICT departments' new sections — no real
  // HR record exists for these (simulation accounts only), so personnel
  // numbers continue the 9xxx dummy block. Each department needs both an
  // active dept_head (approval routing — Marlon/Abeer already cover
  // OSCM/EHRD, OSPR/ESCD had none) and an active agent with a real section
  // (auto-assignment query requires role='agent' AND section_code=?, which
  // a dept_head with section:null can never satisfy).
  { id: 28, name: 'Geeta Bose', ar: 'Geeta Bose', email: 'geeta.bose127@example.com', role: 'dept_head', dept: 'OSPR', section: null, title: { en: 'Head of Facility Management', ar: 'رئيس إدارة المرافق' }, personnelNumber: '9013' },
  { id: 29, name: 'Mohan Kulkarni', ar: 'Mohan Kulkarni', email: 'mohan.kulkarni128@example.com', role: 'agent', dept: 'OSPR', section: 'OSPR_FM', title: { en: 'Facility Coordinator', ar: 'منسق مرافق' }, personnelNumber: '9014' },
  { id: 30, name: 'Swathi Iyer', ar: 'Swathi Iyer', email: 'swathi.iyer129@example.com', role: 'agent', dept: 'OSCM', section: 'OSCM_SC', title: { en: 'Supply Chain Agent', ar: 'أخصائي سلسلة إمداد' }, personnelNumber: '9015' },
  { id: 31, name: 'Prakash Singh', ar: 'Prakash Singh', email: 'prakash.singh130@example.com', role: 'dept_head', dept: 'ESCD', section: null, title: { en: 'Head of Safety & Security', ar: 'رئيس السلامة والأمن' }, personnelNumber: '9016' },
  { id: 32, name: 'Latha Mishra', ar: 'Latha Mishra', email: 'latha.mishra131@example.com', role: 'agent', dept: 'ESCD', section: 'ESCD_SS', title: { en: 'Security Officer', ar: 'ضابط أمن' }, personnelNumber: '9017' },
  { id: 33, name: 'Harish Varma', ar: 'Harish Varma', email: 'harish.varma132@example.com', role: 'agent', dept: 'EHRD', section: 'EHRD_HR', title: { en: 'HR Services Officer', ar: 'أخصائية خدمات موارد بشرية' }, personnelNumber: '9018' },

  // One section_manager per EITD section — without these, every
  // approval-required subcategory across ERP/HIS/NET/HD/ESV/SYSAD still
  // resolves to the single department-level ICT Director (approvals.js
  // priority order is ict_manager -> dept_head -> section_manager), which
  // would make the new per-system-ownership catalog and the ticket
  // creation approver preview technically correct but not actually show
  // per-system ownership.
  // ERP (Rahul Sharma, id 7), SYSAD (Suresh Nair, id 19), NET (Syed Shah
  // Mishra, id 17) and ESV (Sunil Joshi, id 23) now have
  // real employees promoted to section_manager — see their entries above.
  // The placeholders they replaced — Karthik Reddy (id 34, ERP),
  // Mohan Verma (id 39-orig, SYSAD), Prakash Singh (id 36, NET) and
  // Latha Patel (id 38, ESV) — are deactivated directly in the database
  // (not deleted — already-live rows, audit history) rather than removed
  // here; removing them from this array only stops seed.js from touching
  // them going forward, it doesn't retroactively deactivate an existing row.
  { id: 35, name: 'Jaya Nair', ar: 'Jaya Nair', email: 'jaya.nair133@example.com', role: 'section_manager', dept: 'EITD', section: 'HIS', title: { en: 'HIS Section Manager', ar: 'مديرة قسم أنظمة المعلومات الصحية' }, personnelNumber: '9020' },
  { id: 37, name: 'Sunil Verma', ar: 'Sunil Verma', email: 'sunil.verma134@example.com', role: 'section_manager', dept: 'EITD', section: 'HD', title: { en: 'Helpdesk Section Manager', ar: 'مدير قسم مكتب المساعدة' }, personnelNumber: '9022' },
  { id: 39, name: 'Anjali Joshi', ar: 'Anjali Joshi', email: 'anjali.joshi135@example.com', role: 'agent', dept: 'EITD', section: 'ESV', title: { en: 'Senior Software Developer', ar: 'مطور برمجيات أول' }, personnelNumber: '9025' },

  // Placeholder staff for the 19 departments that had zero seeded users —
  // simulation accounts only, no real HR record, personnel numbers
  // continue the 9xxx dummy block. One dept_head (approval routing) +
  // one agent with a real section (auto-assignment) per department,
  // matching the pattern already used for OSPR/OSCM/ESCD/EHRD above.
  { id: 40, name: 'Dinesh Pandey', ar: 'Dinesh Pandey', email: 'dinesh.pandey136@example.com', role: 'dept_head', dept: 'EECO', section: null, title: { en: 'Chief Executive Office Head', ar: 'رئيس مكتب الرئيس التنفيذي' }, personnelNumber: '9026' },
  { id: 41, name: 'Radha Thomas', ar: 'Radha Thomas', email: 'radha.thomas137@example.com', role: 'agent', dept: 'EECO', section: 'EECO_GEN', title: { en: 'Executive Office Coordinator', ar: 'منسقة المكتب التنفيذي' }, personnelNumber: '9027' },
  { id: 42, name: 'Kiran Pillai', ar: 'Kiran Pillai', email: 'kiran.pillai138@example.com', role: 'dept_head', dept: 'EDO', section: null, title: { en: 'Executive Director Office Head', ar: 'رئيس مكتب المدير التنفيذي' }, personnelNumber: '9028' },
  { id: 43, name: 'Sneha Krishnan', ar: 'Sneha Krishnan', email: 'sneha.krishnan139@example.com', role: 'agent', dept: 'EDO', section: 'EDO_GEN', title: { en: 'Executive Office Coordinator', ar: 'منسقة المكتب التنفيذي' }, personnelNumber: '9029' },
  { id: 44, name: 'Rajesh Raman', ar: 'Rajesh Raman', email: 'rajesh.raman140@example.com', role: 'dept_head', dept: 'EMED', section: null, title: { en: 'Director of Medical Affairs', ar: 'مدير الشؤون الطبية' }, personnelNumber: '9030' },
  { id: 45, name: 'Usha Mehta', ar: 'Usha Mehta', email: 'usha.mehta141@example.com', role: 'agent', dept: 'EMED', section: 'EMED_GEN', title: { en: 'Medical Affairs Coordinator', ar: 'منسقة الشؤون الطبية' }, personnelNumber: '9031' },
  { id: 46, name: 'Mahesh Reddy', ar: 'Mahesh Reddy', email: 'mahesh.reddy142@example.com', role: 'dept_head', dept: 'PROD', section: null, title: { en: 'Head of Prosthetics & Orthotics', ar: 'رئيسة الأطراف الاصطناعية والأجهزة التعويضية' }, personnelNumber: '9032' },
  { id: 47, name: 'Lavanya Gupta', ar: 'Lavanya Gupta', email: 'lavanya.gupta143@example.com', role: 'agent', dept: 'PROD', section: 'PROD_GEN', title: { en: 'Prosthetics Technician', ar: 'فني أطراف اصطناعية' }, personnelNumber: '9033' },
  { id: 48, name: 'Venkat Chandran', ar: 'Venkat Chandran', email: 'venkat.chandran144@example.com', role: 'dept_head', dept: 'OREH', section: null, title: { en: 'Head of Advanced Surgical Center', ar: 'رئيس مركز الجراحة المتقدمة' }, personnelNumber: '9034' },
  { id: 49, name: 'Sushma Murthy', ar: 'Sushma Murthy', email: 'sushma.murthy145@example.com', role: 'agent', dept: 'OREH', section: 'OREH_GEN', title: { en: 'Surgical Center Coordinator', ar: 'منسقة مركز الجراحة' }, personnelNumber: '9035' },
  { id: 50, name: 'Ramya Kumar', ar: 'Ramya Kumar', email: 'ramya.kumar146@example.com', role: 'dept_head', dept: 'SCMC', section: null, title: { en: 'Head of Sultan City Medical Center', ar: 'رئيس مركز مدينة سلطان الطبي' }, personnelNumber: '9036' },
  { id: 51, name: 'Bharath Patel', ar: 'Bharath Patel', email: 'bharath.patel147@example.com', role: 'agent', dept: 'SCMC', section: 'SCMC_GEN', title: { en: 'Medical Center Coordinator', ar: 'منسقة المركز الطبي' }, personnelNumber: '9037' },
  { id: 52, name: 'Kalpana Desai', ar: 'Kalpana Desai', email: 'kalpana.desai148@example.com', role: 'dept_head', dept: 'SADC', section: null, title: { en: 'Head of Sultan Day Care Center', ar: 'رئيسة مركز سلطان للرعاية النهارية' }, personnelNumber: '9038' },
  { id: 53, name: 'Girish Shetty', ar: 'Girish Shetty', email: 'girish.shetty149@example.com', role: 'agent', dept: 'SADC', section: 'SADC_GEN', title: { en: 'Day Care Coordinator', ar: 'منسقة الرعاية النهارية' }, personnelNumber: '9039' },
  { id: 54, name: 'Padma Sharma', ar: 'Padma Sharma', email: 'padma.sharma150@example.com', role: 'dept_head', dept: 'RRCD', section: null, title: { en: 'Head of Residential Rehabilitation Center', ar: 'رئيس مركز التأهيل الإيوائي' }, personnelNumber: '9040' },
  { id: 55, name: 'Ashok Rao', ar: 'Ashok Rao', email: 'ashok.rao151@example.com', role: 'agent', dept: 'RRCD', section: 'RRCD_GEN', title: { en: 'Rehabilitation Coordinator', ar: 'منسقة التأهيل' }, personnelNumber: '9041' },
  { id: 56, name: 'Vani Naidu', ar: 'Vani Naidu', email: 'vani.naidu152@example.com', role: 'dept_head', dept: 'HHCD', section: null, title: { en: 'Head of Home Health Care', ar: 'رئيس الرعاية الصحية المنزلية' }, personnelNumber: '9042' },
  { id: 57, name: 'Rahul Hegde', ar: 'Rahul Hegde', email: 'rahul.hegde153@example.com', role: 'agent', dept: 'HHCD', section: 'HHCD_GEN', title: { en: 'Home Health Care Coordinator', ar: 'منسقة الرعاية الصحية المنزلية' }, personnelNumber: '9043' },
  { id: 58, name: 'Priya Subramanian', ar: 'Priya Subramanian', email: 'priya.subramanian154@example.com', role: 'dept_head', dept: 'PEXD', section: null, title: { en: 'Head of People Experience', ar: 'رئيس تجربة الموظفين' }, personnelNumber: '9044' },
  { id: 59, name: 'Arun Menon', ar: 'Arun Menon', email: 'arun.menon155@example.com', role: 'agent', dept: 'PEXD', section: 'PEXD_GEN', title: { en: 'People Experience Coordinator', ar: 'منسقة تجربة الموظفين' }, personnelNumber: '9045' },
  { id: 60, name: 'Meena Das', ar: 'Meena Das', email: 'meena.das156@example.com', role: 'dept_head', dept: 'RCMD', section: null, title: { en: 'Head of Revenue Cycle Management', ar: 'رئيس إدارة دورة الإيرادات' }, personnelNumber: '9046' },
  { id: 61, name: 'Suresh Bose', ar: 'Suresh Bose', email: 'suresh.bose157@example.com', role: 'agent', dept: 'RCMD', section: 'RCMD_GEN', title: { en: 'Revenue Cycle Analyst', ar: 'محللة دورة الإيرادات' }, personnelNumber: '9047' },
  { id: 62, name: 'Lakshmi Kulkarni', ar: 'Lakshmi Kulkarni', email: 'lakshmi.kulkarni158@example.com', role: 'dept_head', dept: 'PTF', section: null, title: { en: 'Head of Patient Treatment Fund', ar: 'رئيس صندوق علاج المرضى' }, personnelNumber: '9048' },
  { id: 63, name: 'Vijay Iyer', ar: 'Vijay Iyer', email: 'vijay.iyer159@example.com', role: 'agent', dept: 'PTF', section: 'PTF_GEN', title: { en: 'Patient Fund Coordinator', ar: 'منسقة صندوق المرضى' }, personnelNumber: '9049' },
  { id: 64, name: 'Anita Singh', ar: 'Anita Singh', email: 'anita.singh160@example.com', role: 'dept_head', dept: 'OPNT', section: null, title: { en: 'Head of Patient Affairs', ar: 'رئيس شؤون المرضى' }, personnelNumber: '9050' },
  { id: 65, name: 'Karthik Mishra', ar: 'Karthik Mishra', email: 'karthik.mishra161@example.com', role: 'agent', dept: 'OPNT', section: 'OPNT_GEN', title: { en: 'Patient Affairs Coordinator', ar: 'منسقة شؤون المرضى' }, personnelNumber: '9051' },
  { id: 66, name: 'Divya Varma', ar: 'Divya Varma', email: 'divya.varma162@example.com', role: 'dept_head', dept: 'OPED', section: null, title: { en: 'Head of Patient Experience', ar: 'رئيس تجربة المريض' }, personnelNumber: '9052' },
  { id: 67, name: 'Ravi Nair', ar: 'Ravi Nair', email: 'ravi.nair163@example.com', role: 'agent', dept: 'OPED', section: 'OPED_GEN', title: { en: 'Patient Experience Coordinator', ar: 'منسقة تجربة المريض' }, personnelNumber: '9053' },
  { id: 68, name: 'Sunita Verma', ar: 'Sunita Verma', email: 'sunita.verma164@example.com', role: 'dept_head', dept: 'EQMD', section: null, title: { en: 'Head of Quality Management', ar: 'رئيس إدارة الجودة' }, personnelNumber: '9054' },
  { id: 69, name: 'Manoj Joshi', ar: 'Manoj Joshi', email: 'manoj.joshi165@example.com', role: 'agent', dept: 'EQMD', section: 'EQMD_GEN', title: { en: 'Quality Officer', ar: 'أخصائية جودة' }, personnelNumber: '9055' },
  { id: 70, name: 'Kavitha Pandey', ar: 'Kavitha Pandey', email: 'kavitha.pandey166@example.com', role: 'dept_head', dept: 'OEDU', section: null, title: { en: 'Head of Education & Staff Development', ar: 'رئيس التعليم وتطوير الموظفين' }, personnelNumber: '9056' },
  { id: 71, name: 'Sanjay Thomas', ar: 'Sanjay Thomas', email: 'sanjay.thomas167@example.com', role: 'agent', dept: 'OEDU', section: 'OEDU_GEN', title: { en: 'Training Coordinator', ar: 'منسقة التدريب' }, personnelNumber: '9057' },
  { id: 72, name: 'Deepa Pillai', ar: 'Deepa Pillai', email: 'deepa.pillai168@example.com', role: 'dept_head', dept: 'RSCD', section: null, title: { en: 'Head of Research & Scientific Center', ar: 'رئيس مركز الأبحاث والمركز العلمي' }, personnelNumber: '9058' },
  { id: 73, name: 'Ganesh Krishnan', ar: 'Ganesh Krishnan', email: 'ganesh.krishnan169@example.com', role: 'agent', dept: 'RSCD', section: 'RSCD_GEN', title: { en: 'Research Coordinator', ar: 'منسقة الأبحاث' }, personnelNumber: '9059' },
  { id: 74, name: 'Revathi Raman', ar: 'Revathi Raman', email: 'revathi.raman170@example.com', role: 'dept_head', dept: 'EBUS', section: null, title: { en: 'Head of Corporate Development', ar: 'رئيس التطوير المؤسسي' }, personnelNumber: '9060' },
  { id: 75, name: 'Ajay Mehta', ar: 'Ajay Mehta', email: 'ajay.mehta171@example.com', role: 'agent', dept: 'EBUS', section: 'EBUS_GEN', title: { en: 'Corporate Development Analyst', ar: 'محللة التطوير المؤسسي' }, personnelNumber: '9061' },
  { id: 76, name: 'Pooja Reddy', ar: 'Pooja Reddy', email: 'pooja.reddy172@example.com', role: 'dept_head', dept: 'SISC', section: null, title: { en: 'Head of SESC', ar: 'رئيس SESC' }, personnelNumber: '9062' },
  { id: 77, name: 'Vikram Gupta', ar: 'Vikram Gupta', email: 'vikram.gupta173@example.com', role: 'agent', dept: 'SISC', section: 'SISC_GEN', title: { en: 'SESC Coordinator', ar: 'منسقة SESC' }, personnelNumber: '9063' },
  { id: 78, name: 'Nisha Chandran', ar: 'Nisha Chandran', email: 'nisha.chandran174@example.com', role: 'agent', dept: 'EITD', section: 'CYBER', title: { en: 'Cybersecurity Analyst', ar: 'محلل أمن سيبراني' }, personnelNumber: '9064' },
];

// All workflow approvals (ticket approvals, task review sign-off, escalation
// default recipient) route to the ICT Director.
export const WORKFLOW_APPROVER = 13;

export const userName = (id, lang) => {
  const u = USERS.find((x) => x.id === id);
  return u ? (lang === 'ar' ? u.ar : u.name) : '—';
};

// --------------------------------------------------------------------- queues
export const QUEUES = [
  { code: 'EITD', icon: '💻' },
  { code: 'OSPR', icon: '🏗️' },
  { code: 'OSCM', icon: '📦' },
  { code: 'ESCD', icon: '🛡️' },
  { code: 'EHRD', icon: '👥' },
];

// ------------------------------------------------- request types & categories
// Category 1 routes the ticket to a section; Category 2 refines it and can
// require department-head approval.
export const REQUEST_TYPES = ['incident', 'service_request'];

// ICT categories below are sourced directly from SBAHC's real "IT Service &
// Technical Catalogue v5" (Jul 2026) — each category is one catalogued
// service, each subcategory one of that service's own listed sub-services.
// Per owner instruction: Business Collaboration Tool O365, integration-heavy
// items, Active Directory / AD-heavy Identity & Access, and anything under
// Security & Compliance are deliberately NOT modeled here (handled
// elsewhere / out of demo scope). Non-ICT categories (OSPR/OSCM/ESCD/EHRD)
// below are untouched.
export const CATEGORIES = [
  {
    code: 'HIS', icon: '🏥', section: 'HIS', queue: 'EITD',
    en: 'Health Information System (EMR)', ar: 'نظام المعلومات الصحية',
    sub: [
      { code: 'HIS_CLINICAL', en: 'Clinical Modules Support', ar: 'دعم الوحدات السريرية', approval: false },
      { code: 'HIS_CONFIG', en: 'HIS Configuration & Reporting', ar: 'تهيئة وتقارير النظام الصحي', approval: true },
      { code: 'HIS_LIS', en: 'Laboratory Information System (LIS)', ar: 'نظام معلومات المختبر', approval: false },
      { code: 'HIS_RCM', en: 'Revenue Cycle Management (Billing/Claims/Coding)', ar: 'إدارة دورة الإيرادات (الفواتير/المطالبات/الترميز)', approval: false },
      { code: 'HIS_WORKFLOW', en: 'Clinical Workflow (Admissions/IP/ED/Referrals)', ar: 'مسار العمل السريري (الدخول/الطوارئ/الإحالات)', approval: true },
    ],
  },
  {
    code: 'ERP', icon: '📊', section: 'ERP', queue: 'EITD',
    en: 'Enterprise Resource Planning (ERP)', ar: 'تخطيط الموارد (D365)',
    sub: [
      { code: 'ERP_FIN', en: 'Finance (General Ledger, Accounts Payable)', ar: 'المالية (دفتر الأستاذ والذمم الدائنة)', approval: false },
      { code: 'ERP_PROC', en: 'Procurement & Sourcing', ar: 'المشتريات والتوريد', approval: true },
      { code: 'ERP_INV', en: 'Inventory Management', ar: 'إدارة المخزون', approval: false },
      { code: 'ERP_HR_SELF', en: 'Payroll & HR Self Service', ar: 'الرواتب والخدمة الذاتية للموارد البشرية', approval: false },
    ],
  },
  {
    code: 'ESV', icon: '🌐', section: 'ESV', queue: 'EITD',
    en: 'E-Services (Business & Internet Website)', ar: 'الخدمات الإلكترونية (الموقع والبوابات)',
    sub: [
      { code: 'ESV_WEB', en: 'City Website (public-facing)', ar: 'الموقع الإلكتروني للمدينة', approval: false },
      { code: 'ESV_PORTAL', en: 'E-Services Portal (Feedback, Complaints, Food Request)', ar: 'بوابة الخدمات الإلكترونية (الملاحظات والشكاوى وطلب الوجبات)', approval: false },
      { code: 'ESV_MOBILE', en: 'Mobile Application Support', ar: 'دعم تطبيق الجوال', approval: false },
      { code: 'ESV_ENH', en: 'Enhancement', ar: 'تحسين', approval: true },
      { code: 'ESV_APPT', en: 'Appointment', ar: 'موعد', approval: false },
    ],
  },
  {
    code: 'HD', icon: '🛟', section: 'HD', queue: 'EITD',
    en: 'IT Support', ar: 'الدعم التقني',
    sub: [
      { code: 'HD_ENDUSER', en: 'End-User Support', ar: 'دعم المستخدمين', approval: false },
      { code: 'HD_REMOTE', en: 'Remote Support', ar: 'الدعم عن بُعد', approval: false },
      { code: 'HD_ONSITE', en: 'On-site Support', ar: 'الدعم الميداني', approval: false },
      { code: 'HD_NEWUSER', en: 'New User Account', ar: 'حساب مستخدم جديد', approval: true },
      { code: 'HD_PWD', en: 'Password Reset / Change', ar: 'إعادة تعيين كلمة المرور', approval: false },
      { code: 'HD_HW', en: 'Computer / Hardware', ar: 'الحاسب / الأجهزة', approval: false },
    ],
  },
  {
    code: 'HD_TICKETING', icon: '📞', section: 'HD', queue: 'EITD',
    en: 'IT Ticketing System', ar: 'نظام التذاكر',
    sub: [
      { code: 'HD_HELPDESK', en: 'Helpdesk & SLA Services', ar: 'خدمات مكتب المساعدة واتفاقية مستوى الخدمة', approval: false },
      { code: 'HD_CALLCENTER', en: 'Call Center', ar: 'مركز الاتصال', approval: false },
    ],
  },
  {
    code: 'NET', icon: '📶', section: 'NET', queue: 'EITD',
    en: 'Campus LAN and WAN Network Management', ar: 'إدارة شبكة المحلية والواسعة',
    sub: [
      { code: 'NET_WIFI', en: 'Wi-Fi / Connectivity', ar: 'واي فاي / الاتصال', approval: false },
      { code: 'NET_LAN', en: 'Campus LAN / WLAN', ar: 'الشبكة المحلية / اللاسلكية', approval: false },
      { code: 'NET_WAN', en: 'WAN & VPN Services', ar: 'خدمات الشبكة الواسعة والاتصال البعيد', approval: true },
      { code: 'NET_PRINT', en: 'Printer & Peripherals', ar: 'الطابعات والملحقات', approval: false },
    ],
  },
  {
    code: 'APPDEV', icon: '💻', section: 'APPDEV', queue: 'EITD',
    en: 'Application Development and Maintenance', ar: 'تطوير التطبيقات وصيانتها',
    sub: [
      { code: 'APPDEV_NEW', en: 'Application Development', ar: 'تطوير تطبيق', approval: true },
      { code: 'APPDEV_MAINT', en: 'Application Maintenance & Support', ar: 'صيانة ودعم التطبيقات', approval: false },
      { code: 'APPDEV_ENH', en: 'Enhancement', ar: 'تحسين', approval: true },
      { code: 'APPDEV_BUG', en: 'Bug Fix', ar: 'إصلاح خلل', approval: false },
    ],
  },
  {
    code: 'SYSAD_DC', icon: '🖥️', section: 'SYSAD', queue: 'EITD',
    en: 'Data Center, Server & Release/Patch Management', ar: 'مركز البيانات وإدارة الخوادم والتحديثات',
    sub: [
      { code: 'SYSAD_SERVER', en: 'Server / Virtual Server Hosting', ar: 'استضافة الخوادم / الخوادم الافتراضية', approval: true },
      { code: 'SYSAD_PATCH', en: 'Release & Patch Management', ar: 'إدارة الإصدارات والتحديثات', approval: true },
      { code: 'SYSAD_DCSUPPORT', en: 'Data Center Support', ar: 'دعم مركز البيانات', approval: false },
    ],
  },
  {
    code: 'SYSAD_BACKUP', icon: '💾', section: 'SYSAD', queue: 'EITD',
    en: 'Data Storage, Backup & Recovery Management', ar: 'التخزين والنسخ الاحتياطي والاسترجاع',
    sub: [
      { code: 'SYSAD_BACKUP_MGT', en: 'Backup Management', ar: 'إدارة النسخ الاحتياطي', approval: false },
      { code: 'SYSAD_RECOVERY', en: 'Recovery Request', ar: 'طلب استرجاع', approval: true },
      { code: 'SYSAD_BACKUP_MON', en: 'Backup Monitoring', ar: 'مراقبة النسخ الاحتياطي', approval: false },
    ],
  },
  {
    code: 'HD_HWSW', icon: '🔧', section: 'HD', queue: 'EITD',
    en: 'Hardware and Software Maintenance', ar: 'صيانة الأجهزة والبرمجيات',
    sub: [
      { code: 'HD_HWSW_LIFECYCLE', en: 'IT Asset Lifecycle Flow', ar: 'دورة حياة الأصول التقنية', approval: false },
      { code: 'HD_SW', en: 'Software Installation', ar: 'تثبيت البرامج', approval: true },
    ],
  },
  {
    code: 'ITGOV_PROC', icon: '🛒', section: 'ITGOV', queue: 'EITD',
    en: 'IT Procurement & Asset Lifecycle Management', ar: 'المشتريات التقنية وإدارة دورة حياة الأصول',
    sub: [
      { code: 'ITGOV_PROC_NEW', en: 'IT Purchase', ar: 'شراء تقني', approval: true },
      { code: 'ITGOV_PROC_ASSET', en: 'Asset Lifecycle', ar: 'دورة حياة الأصل', approval: false },
      { code: 'ITGOV_PROC_REPL', en: 'Replacement / Renewal', ar: 'استبدال / تجديد', approval: true },
    ],
  },
  {
    code: 'ITGOV_LIC', icon: '📜', section: 'ITGOV', queue: 'EITD',
    en: 'IT Compliance, Licensing & Renewals Management', ar: 'الامتثال التقني وإدارة التراخيص والتجديدات',
    sub: [
      { code: 'ITGOV_LIC_RENEW', en: 'License Renewal', ar: 'تجديد ترخيص', approval: true },
      { code: 'ITGOV_LIC_REQ', en: 'License Request', ar: 'طلب ترخيص', approval: true },
      { code: 'ITGOV_LIC_TRACK', en: 'License Tracking', ar: 'متابعة التراخيص', approval: false },
    ],
  },
  {
    code: 'ITGOV_DR', icon: '🛟', section: 'ITGOV', queue: 'EITD',
    en: 'Disaster Recovery & Business Continuity', ar: 'التعافي من الكوارث واستمرارية الأعمال',
    sub: [
      { code: 'ITGOV_DR_PLAN', en: 'Disaster Recovery', ar: 'التعافي من الكوارث', approval: true },
      { code: 'ITGOV_DR_BCP', en: 'Business Continuity', ar: 'استمرارية الأعمال', approval: true },
      { code: 'ITGOV_DR_TEST', en: 'Recovery Planning / Test', ar: 'تخطيط / اختبار الاسترجاع', approval: false },
    ],
  },
  {
    code: 'ITGOV_VENDOR', icon: '🤝', section: 'ITGOV', queue: 'EITD',
    en: 'Contract & Vendor Management', ar: 'إدارة العقود والموردين',
    sub: [
      { code: 'ITGOV_VENDOR_MGT', en: 'Vendor Management', ar: 'إدارة المورّد', approval: false },
      { code: 'ITGOV_CONTRACT', en: 'Contract Management', ar: 'إدارة العقد', approval: true },
      { code: 'ITGOV_VENDOR_ISSUE', en: 'Vendor Issue', ar: 'مشكلة مورّد', approval: false },
    ],
  },
  {
    code: 'ITGOV_PLAN', icon: '🧭', section: 'ITGOV', queue: 'EITD',
    en: 'Technology Planning Services', ar: 'خدمات التخطيط التقني',
    sub: [
      { code: 'ITGOV_PLAN_ROADMAP', en: 'IT Roadmap', ar: 'خارطة طريق تقنية', approval: false },
      { code: 'ITGOV_PLAN_ASSESS', en: 'Technology Assessment', ar: 'تقييم تقني', approval: true },
    ],
  },
  {
    code: 'CYBER_SEC', icon: '🛡️', section: 'CYBER', queue: 'EITD',
    en: 'Cybersecurity Services', ar: 'خدمات الأمن السيبراني',
    sub: [
      { code: 'CYBER_INCIDENT', en: 'Security Incident', ar: 'حادث أمني', approval: false },
      { code: 'CYBER_PHISHING', en: 'Phishing / Suspicious Email', ar: 'تصيّد / بريد مشبوه', approval: false },
      { code: 'CYBER_COMPROMISE', en: 'Account Compromise', ar: 'اختراق حساب', approval: false },
      { code: 'CYBER_ACCESS', en: 'Security Access Review', ar: 'مراجعة صلاحيات أمنية', approval: true },
    ],
  },
  {
    code: 'OSPR_MAINT', icon: '🔧', section: 'OSPR_FM', queue: 'OSPR',
    en: 'Maintenance Request', ar: 'طلب صيانة',
    sub: [
      { code: 'OSPR_MAINT_ELEC', en: 'Electrical', ar: 'كهرباء', approval: false },
      { code: 'OSPR_MAINT_PLUMB', en: 'Plumbing', ar: 'سباكة', approval: false },
      { code: 'OSPR_MAINT_HVAC', en: 'HVAC', ar: 'تكييف', approval: false },
      { code: 'OSPR_MAINT_GEN', en: 'General Maintenance', ar: 'صيانة عامة', approval: false },
    ],
  },
  {
    code: 'OSPR_FURN', icon: '🪑', section: 'OSPR_FM', queue: 'OSPR',
    en: 'New Furniture / Equipment', ar: 'أثاث / معدات جديدة',
    sub: [
      { code: 'OSPR_FURN_FURN', en: 'Furniture', ar: 'أثاث', approval: true },
      { code: 'OSPR_FURN_EQUIP', en: 'Equipment', ar: 'معدات', approval: true },
      { code: 'OSPR_FURN_REPL', en: 'Replacement', ar: 'استبدال', approval: true },
    ],
  },
  {
    code: 'OSPR_SPACE', icon: '🏢', section: 'OSPR_FM', queue: 'OSPR',
    en: 'Space / Office Setup', ar: 'إعداد المساحات / المكاتب',
    sub: [
      { code: 'OSPR_SPACE_NEW', en: 'New Office', ar: 'مكتب جديد', approval: true },
      { code: 'OSPR_SPACE_MOD', en: 'Office Modification', ar: 'تعديل مكتب', approval: true },
      { code: 'OSPR_SPACE_RELO', en: 'Relocation', ar: 'نقل موقع', approval: true },
    ],
  },
  {
    code: 'OSCM_PURCH', icon: '🛒', section: 'OSCM_SC', queue: 'OSCM',
    en: 'Purchase Request', ar: 'طلب شراء',
    sub: [
      { code: 'OSCM_PURCH_NEW', en: 'New Purchase', ar: 'شراء جديد', approval: true },
      { code: 'OSCM_PURCH_REPL', en: 'Replacement', ar: 'استبدال', approval: true },
      { code: 'OSCM_PURCH_URG', en: 'Urgent Purchase', ar: 'شراء عاجل', approval: true },
    ],
  },
  {
    code: 'OSCM_VENDOR', icon: '🚚', section: 'OSCM_SC', queue: 'OSCM',
    en: 'Vendor / Supplier Issue', ar: 'مشكلة مورّد',
    sub: [
      { code: 'OSCM_VENDOR_DEL', en: 'Delivery', ar: 'تسليم', approval: false },
      { code: 'OSCM_VENDOR_QUAL', en: 'Quality', ar: 'جودة', approval: false },
      { code: 'OSCM_VENDOR_COMM', en: 'Supplier Communication', ar: 'تواصل مع المورّد', approval: false },
    ],
  },
  {
    code: 'OSCM_INV', icon: '📦', section: 'OSCM_SC', queue: 'OSCM',
    en: 'Inventory / Stock Issue', ar: 'مشكلة مخزون',
    sub: [
      { code: 'OSCM_INV_AVAIL', en: 'Stock Availability', ar: 'توفر المخزون', approval: false },
      { code: 'OSCM_INV_DISC', en: 'Inventory Discrepancy', ar: 'تباين في المخزون', approval: false },
      { code: 'OSCM_INV_WH', en: 'Warehouse Issue', ar: 'مشكلة مستودع', approval: false },
    ],
  },
  {
    code: 'ESCD_INCID', icon: '🚨', section: 'ESCD_SS', queue: 'ESCD',
    en: 'Safety Incident Report', ar: 'بلاغ حادث سلامة',
    sub: [
      { code: 'ESCD_INCID_SAFETY', en: 'Safety Incident', ar: 'حادث سلامة', approval: false },
      { code: 'ESCD_INCID_HAZARD', en: 'Workplace Hazard', ar: 'خطر في مكان العمل', approval: false },
    ],
  },
  {
    code: 'ESCD_BADGE', icon: '🪪', section: 'ESCD_SS', queue: 'ESCD',
    en: 'Access / Badge Request', ar: 'طلب بطاقة دخول',
    sub: [
      { code: 'ESCD_BADGE_NEW', en: 'New Badge', ar: 'بطاقة جديدة', approval: true },
      { code: 'ESCD_BADGE_REPL', en: 'Badge Replacement', ar: 'استبدال بطاقة', approval: true },
    ],
  },
  {
    code: 'ESCD_CONCERN', icon: '🛡️', section: 'ESCD_SS', queue: 'ESCD',
    en: 'Security Concern', ar: 'ملاحظة أمنية',
    sub: [
      { code: 'ESCD_CONCERN_ISSUE', en: 'Security Issue', ar: 'مشكلة أمنية', approval: false },
      { code: 'ESCD_CONCERN_OBS', en: 'Security Observation', ar: 'ملاحظة أمنية', approval: false },
    ],
  },
  {
    code: 'EHRD_LEAVE', icon: '🗓️', section: 'EHRD_HR', queue: 'EHRD',
    en: 'Leave / Attendance Query', ar: 'استفسار إجازة / حضور',
    sub: [
      { code: 'EHRD_LEAVE_ATT', en: 'Attendance', ar: 'حضور', approval: false },
      { code: 'EHRD_LEAVE_LV', en: 'Leave', ar: 'إجازة', approval: false },
    ],
  },
  {
    code: 'EHRD_DOC', icon: '📄', section: 'EHRD_HR', queue: 'EHRD',
    en: 'HR Document Request', ar: 'طلب مستند موارد بشرية',
    sub: [
      { code: 'EHRD_DOC_LETTER', en: 'Employment Letter', ar: 'خطاب تعريف بالعمل', approval: false },
      { code: 'EHRD_DOC_OTHER', en: 'HR Document', ar: 'مستند موارد بشرية', approval: false },
    ],
  },
  {
    code: 'EHRD_POLICY', icon: '📋', section: 'EHRD_HR', queue: 'EHRD',
    en: 'Policy Question', ar: 'استفسار سياسة',
    sub: [
      { code: 'EHRD_POLICY_HR', en: 'HR Policy', ar: 'سياسة الموارد البشرية', approval: false },
      { code: 'EHRD_POLICY_GEN', en: 'General HR Question', ar: 'استفسار عام للموارد البشرية', approval: false },
    ],
  },
];
export const findCat = (c1) => CATEGORIES.find((c) => c.code === c1);
export const findSub = (c1, c2) => findCat(c1)?.sub.find((s) => s.code === c2);

// -------------------------------------------------------- priority & SLA
// Ticket priority: P1 Critical, P2 High, P3 Medium, P4 Low.
// Staff-created tickets are locked to P3 (Medium); department heads may raise
// to P2 (High); only admin/agents can set P1 during triage.
export const SLA = {
  P1: { response: 1, resolution: 4, clock: '24/7' },
  P2: { response: 2, resolution: 8, clock: '24/7' },
  P3: { response: 8, resolution: 24, clock: 'business' },
  P4: { response: 24, resolution: 72, clock: 'business' },
};
export const PRIORITY_MATRIX = {
  '1-1': 'P1', '1-2': 'P2', '2-1': 'P2',
  '1-3': 'P3', '2-2': 'P3', '3-1': 'P3',
  '2-3': 'P4', '3-2': 'P4', '3-3': 'P4',
};

// -------------------------------------------------------------------- tickets
// Status flow: new → triage → (pending_approval) → in_progress ⇄ waiting_user
//              ⇄ on_hold → resolved → closed
export const TICKETS = [
  {
    id: 1, number: 'T-2026-0401', requestType: 'incident',
    cat1: 'ERP', cat2: 'ERP_PROC', section: 'ERP', queue: 'EITD',
    title: { en: 'PR stuck in approval workflow — not reaching Supply Chain', ar: 'طلب شراء عالق في مسار الموافقات — لا يصل إلى سلسلة الإمداد' },
    desc: { en: 'Purchase requisition PR-8842 approved by section head 3 days ago but never appeared in the SCM approval queue. Workflow history shows no error.', ar: 'طلب الشراء PR-8842 اعتمده رئيس القسم قبل ٣ أيام ولم يظهر في قائمة موافقات سلسلة الإمداد. سجل المسار لا يُظهر خطأ.' },
    requester: 4, dept: 'RPS',
    priority: 'P2', status: 'in_progress', assignee: 7,
    createdAt: h(-6), respDue: h(-4), resDue: h(2),
    approval: null, reassign: null,
    comments: [
      { by: 7, at: h(-3), text: { en: 'Workflow instance found stuck at a deleted approver step. Re-activating with corrected hierarchy.', ar: 'وُجد المسار متوقفاً عند خطوة معتمد محذوف. تجري إعادة تفعيله بالتسلسل الصحيح.' } },
    ],
    history: [
      { at: h(-6), text: { en: 'Ticket created', ar: 'أُنشئت التذكرة' } },
      { at: h(-6), text: { en: 'Auto-assigned to ERP & Business Applications', ar: 'أُسندت تلقائياً لقسم تخطيط الموارد' } },
      { at: h(-4), text: { en: 'Work started', ar: 'بدأ العمل' } },
    ],
  },
  {
    id: 2, number: 'T-2026-0402', requestType: 'incident',
    cat1: 'ERP', cat2: 'ERP_HR_SELF', section: 'ERP', queue: 'EITD',
    title: { en: 'ESS application not opening for night-shift staff', ar: 'تطبيق الخدمة الذاتية لا يفتح لموظفي الوردية الليلية' },
    desc: { en: 'Employee Self-Service shows a blank page after login for several users since last night. Day-shift users unaffected.', ar: 'تطبيق الخدمة الذاتية يعرض صفحة فارغة بعد تسجيل الدخول لعدة مستخدمين منذ الليلة الماضية. مستخدمو الوردية النهارية غير متأثرين.' },
    requester: 2, dept: 'ONSD',
    priority: 'P2', status: 'waiting_user',
    assignee: 8,
    createdAt: h(-20), respDue: h(-18), resDue: h(-12),
    approval: null, reassign: null,
    comments: [
      { by: 8, at: h(-16), text: { en: 'Could not reproduce on test accounts. Please share a screenshot of the blank page and the browser version used at the nursing station.', ar: 'تعذّر تكرار المشكلة على حسابات الاختبار. فضلاً أرسلوا لقطة شاشة للصفحة الفارغة وإصدار المتصفح في محطة التمريض.' } },
    ],
    history: [
      { at: h(-20), text: { en: 'Ticket created', ar: 'أُنشئت التذكرة' } },
      { at: h(-19), text: { en: 'Auto-assigned to ERP & Business Applications', ar: 'أُسندت تلقائياً لقسم تخطيط الموارد' } },
      { at: h(-16), text: { en: 'Waiting for user response', ar: 'بانتظار رد المستخدم' } },
    ],
  },
  {
    id: 3, number: 'T-2026-0403', requestType: 'incident',
    cat1: 'ERP', cat2: 'ERP_HR_SELF', section: 'ERP', queue: 'EITD',
    title: { en: 'Employee certificate not downloading from ESS', ar: 'تعذّر تنزيل شهادة الموظف من الخدمة الذاتية' },
    desc: { en: 'Salary certificate request completes but the PDF download returns a server error. Needed for a bank application.', ar: 'طلب شهادة الراتب يكتمل لكن تنزيل الملف يعطي خطأ في الخادم. الشهادة مطلوبة لمعاملة بنكية.' },
    requester: 8, dept: 'EITD',
    priority: 'P3', status: 'new', assignee: 7,
    createdAt: h(-2), respDue: h(6), resDue: h(22),
    approval: null,
    reassign: { requestedBy: 8, state: 'pending', at: h(-1) },
    comments: [],
    history: [
      { at: h(-2), text: { en: 'Ticket created', ar: 'أُنشئت التذكرة' } },
      { at: h(-2), text: { en: 'Auto-assigned to ERP & Business Applications', ar: 'أُسندت تلقائياً لقسم تخطيط الموارد' } },
      { at: h(-1), text: { en: 'Reassignment requested by Meena', ar: 'طلبت سارة إعادة الإسناد' } },
    ],
  },
  {
    id: 4, number: 'T-2026-0404', requestType: 'incident',
    cat1: 'HIS', cat2: 'HIS_CLINICAL', section: 'HIS', queue: 'EITD',
    title: { en: 'Paracetamol shows out-of-stock in HIS while available in pharmacy', ar: 'الباراسيتامول يظهر غير متوفر في النظام الصحي رغم توفره في الصيدلية' },
    desc: { en: 'HIS stock display shows zero on-hand for Paracetamol 500mg while the pharmacy inventory system shows stock available. Prescribers are switching unnecessarily to alternatives.', ar: 'شاشة المخزون في النظام الصحي تعرض رصيداً صفرياً للباراسيتامول ٥٠٠ملغ بينما نظام مخزون الصيدلية يُظهر توفره. الواصفون يتحولون لبدائل دون داعٍ.' },
    requester: 2, dept: 'ONSD',
    priority: 'P2', status: 'in_progress', assignee: 9,
    createdAt: h(-4), respDue: h(-2), resDue: h(4),
    approval: null, reassign: null,
    comments: [
      { by: 9, at: h(-1), text: { en: 'Stock-sync job between pharmacy system and HIS failed overnight. Manual sync running; investigating root cause.', ar: 'فشلت وظيفة مزامنة المخزون بين نظام الصيدلية والنظام الصحي ليلاً. تجري مزامنة يدوية والتحقق من السبب الجذري.' } },
    ],
    history: [
      { at: h(-4), text: { en: 'Ticket created', ar: 'أُنشئت التذكرة' } },
      { at: h(-4), text: { en: 'Auto-assigned to Health Information Systems', ar: 'أُسندت تلقائياً لقسم أنظمة المعلومات الصحية' } },
      { at: h(-2), text: { en: 'Work started', ar: 'بدأ العمل' } },
    ],
  },
  {
    id: 5, number: 'T-2026-0405', requestType: 'service_request',
    cat1: 'HIS', cat2: 'HIS_WORKFLOW', section: 'HIS', queue: 'EITD',
    title: { en: 'New ward creation — Rehabilitation Ward 5 (24 beds)', ar: 'إنشاء جناح جديد — جناح التأهيل ٥ (٢٤ سريراً)' },
    desc: { en: 'Configure new Rehabilitation Ward 5 in HIS: 24 beds, bed board, nursing station mapping, and order routing before the wing opens next month.', ar: 'تهيئة جناح التأهيل ٥ في النظام الصحي: ٢٤ سريراً، لوحة الأسرّة، ربط محطة التمريض، وتوجيه الطلبات قبل افتتاح الجناح الشهر القادم.' },
    requester: 2, dept: 'ONSD',
    priority: 'P3', status: 'pending_approval', assignee: null,
    createdAt: h(-26), respDue: h(20), resDue: h(60),
    approval: { required: true, approver: 13, state: 'pending' },
    reassign: null, comments: [],
    history: [
      { at: h(-26), text: { en: 'Ticket created', ar: 'أُنشئت التذكرة' } },
      { at: h(-25), text: { en: 'Routed for department-head approval', ar: 'أُحيلت لموافقة رئيس القسم' } },
    ],
  },
  {
    id: 6, number: 'T-2026-0406', requestType: 'service_request',
    cat1: 'HD', cat2: 'HD_NEWUSER', section: 'HD', queue: 'EITD',
    title: { en: 'New user accounts — 3 physiotherapy interns', ar: 'حسابات مستخدمين جدد — ٣ متدربين في العلاج الطبيعي' },
    desc: { en: 'Create domain, email and ESS accounts for three interns starting Sunday. Profiles to mirror the standard physiotherapist template.', ar: 'إنشاء حسابات النطاق والبريد والخدمة الذاتية لثلاثة متدربين يبدؤون الأحد. الملفات مطابقة لقالب أخصائي العلاج الطبيعي.' },
    requester: 4, dept: 'RPS',
    priority: 'P3', status: 'in_progress', assignee: 3,
    createdAt: d(-2), respDue: d(-1), resDue: d(1),
    approval: { required: true, approver: 13, state: 'approved', at: d(-1), by: 13 },
    reassign: null, comments: [],
    history: [
      { at: d(-2), text: { en: 'Ticket created', ar: 'أُنشئت التذكرة' } },
      { at: d(-1), text: { en: 'Approved by department head', ar: 'وافق رئيس القسم' } },
      { at: d(-1), text: { en: 'Auto-assigned to Helpdesk & End-User Support', ar: 'أُسندت تلقائياً لمكتب المساعدة' } },
    ],
  },
  {
    id: 7, number: 'T-2026-0407', requestType: 'service_request',
    cat1: 'HD', cat2: 'HD_PWD', section: 'HD', queue: 'EITD',
    title: { en: 'Password change — locked domain account', ar: 'تغيير كلمة المرور — حساب نطاق مقفل' },
    desc: { en: 'Account locked after returning from leave; needs unlock and password reset at first login.', ar: 'قُفل الحساب بعد العودة من الإجازة؛ يلزم فتحه وإعادة تعيين كلمة المرور عند أول تسجيل دخول.' },
    requester: 8, dept: 'EITD',
    priority: 'P3', status: 'resolved', assignee: 3,
    createdAt: h(-9), respDue: h(-1), resDue: h(15),
    approval: null, reassign: null,
    comments: [
      { by: 3, at: h(-5), text: { en: 'Account unlocked; temporary password sent via SMS. Please confirm you can sign in.', ar: 'فُتح الحساب وأُرسلت كلمة مرور مؤقتة برسالة نصية. فضلاً أكّدي إمكانية الدخول.' } },
    ],
    history: [
      { at: h(-9), text: { en: 'Ticket created', ar: 'أُنشئت التذكرة' } },
      { at: h(-8), text: { en: 'Auto-assigned to Helpdesk & End-User Support', ar: 'أُسندت تلقائياً لمكتب المساعدة' } },
      { at: h(-5), text: { en: 'Resolved', ar: 'حُلّت' } },
    ],
  },
  {
    id: 8, number: 'T-2026-0408', requestType: 'incident',
    cat1: 'HD', cat2: 'HD_HW', section: 'HD', queue: 'EITD',
    title: { en: 'Computer extremely slow — hydrotherapy reception', ar: 'بطء شديد في الحاسب — استقبال العلاج المائي' },
    desc: { en: 'Reception PC takes 15+ minutes to boot and freezes when the schedule screen opens. Patient check-in is being logged on paper meanwhile.', ar: 'حاسب الاستقبال يستغرق أكثر من ١٥ دقيقة للإقلاع ويتجمد عند فتح شاشة الجدول. يُسجَّل حضور المراجعين ورقياً مؤقتاً.' },
    requester: 4, dept: 'RPS',
    priority: 'P3', status: 'triage', assignee: 3,
    createdAt: h(-5), respDue: h(3), resDue: h(19),
    approval: null, reassign: null, comments: [],
    history: [
      { at: h(-5), text: { en: 'Ticket created', ar: 'أُنشئت التذكرة' } },
      { at: h(-5), text: { en: 'Auto-assigned to Helpdesk & End-User Support', ar: 'أُسندت تلقائياً لمكتب المساعدة' } },
    ],
  },
  {
    id: 9, number: 'T-2026-0409', requestType: 'incident',
    cat1: 'NET', cat2: 'NET_PRINT', section: 'NET', queue: 'EITD',
    title: { en: 'Label printer offline — outpatient pharmacy counter', ar: 'طابعة الملصقات غير متصلة — صيدلية العيادات الخارجية' },
    desc: { en: 'Prescription label printer unreachable from all counter PCs since this morning; IP responds to ping but spooler rejects jobs.', ar: 'تعذّر الوصول لطابعة ملصقات الوصفات من جميع حواسب الكاونتر منذ الصباح؛ العنوان يستجيب للفحص لكن الطابعة ترفض المهام.' },
    requester: 2, dept: 'ONSD',
    priority: 'P2', status: 'on_hold', assignee: 5,
    createdAt: h(-28), respDue: h(-26), resDue: h(-20),
    approval: null, reassign: null,
    comments: [
      { by: 5, at: h(-7), text: { en: 'Print server patch scheduled tonight with vendor; spare USB printer installed at counter 2 as workaround.', ar: 'جدولة تحديث خادم الطباعة الليلة مع المورد؛ رُكّبت طابعة احتياطية على الكاونتر ٢ كحل مؤقت.' } },
    ],
    history: [
      { at: h(-28), text: { en: 'Ticket created', ar: 'أُنشئت التذكرة' } },
      { at: h(-27), text: { en: 'Auto-assigned to Network & Infrastructure', ar: 'أُسندت تلقائياً لقسم الشبكات' } },
      { at: h(-7), text: { en: 'On hold — vendor window tonight', ar: 'معلقة — نافذة المورد الليلة' } },
    ],
  },
  {
    id: 10, number: 'T-2026-0398', requestType: 'incident',
    cat1: 'NET', cat2: 'NET_WIFI', section: 'NET', queue: 'EITD',
    title: { en: 'Wi-Fi drops in rehabilitation gym during sessions', ar: 'انقطاع الواي فاي في صالة التأهيل أثناء الجلسات' },
    desc: { en: 'Therapist tablets lose connectivity mid-session near the east wall of the gym; documentation syncs fail.', ar: 'أجهزة المعالجين اللوحية تفقد الاتصال منتصف الجلسة قرب الجدار الشرقي للصالة؛ تفشل مزامنة التوثيق.' },
    requester: 4, dept: 'RPS',
    priority: 'P3', status: 'closed', assignee: 5,
    createdAt: d(-6), respDue: d(-5), resDue: d(-4),
    approval: null, reassign: null,
    comments: [
      { by: 5, at: d(-4), text: { en: 'Additional access point installed and channels re-planned. Coverage verified with site survey.', ar: 'رُكّبت نقطة بث إضافية وأُعيد تخطيط القنوات. تم التحقق من التغطية بمسح ميداني.' } },
    ],
    history: [
      { at: d(-6), text: { en: 'Ticket created', ar: 'أُنشئت التذكرة' } },
      { at: d(-4), text: { en: 'Resolved', ar: 'حُلّت' } },
      { at: d(-3), text: { en: 'Closed by requester', ar: 'أغلقها مقدم الطلب' } },
    ],
  },
  {
    id: 11, number: 'T-2026-0411', requestType: 'incident',
    cat1: 'ESV', cat2: 'ESV_WEB', section: 'ESV', queue: 'EITD',
    title: { en: 'Appointment booking page throws error on mobile Safari', ar: 'خطأ في صفحة حجز المواعيد على متصفح Safari للجوال' },
    desc: { en: 'Patients on iOS Safari get a blank screen after selecting a clinic; works fine on Chrome/Android. Started after last website release.', ar: 'يظهر للمراجعين على متصفح Safari بنظام iOS شاشة فارغة بعد اختيار العيادة؛ يعمل بشكل سليم على Chrome/Android. بدأت المشكلة بعد آخر إصدار للموقع.' },
    requester: 2, dept: 'ONSD',
    priority: 'P2', status: 'in_progress', assignee: 39,
    createdAt: h(-6), respDue: h(-4), resDue: h(2),
    approval: null, reassign: null,
    comments: [
      { by: 39, at: h(-2), text: { en: 'Reproduced — a Safari-specific date picker regression from the last deploy. Fix in progress, targeting redeploy today.', ar: 'تم إعادة إنتاج المشكلة — خلل في منتقي التاريخ خاص بمتصفح Safari من آخر إصدار. جارٍ الإصلاح، والهدف إعادة النشر اليوم.' } },
    ],
    history: [
      { at: h(-6), text: { en: 'Ticket created', ar: 'أُنشئت التذكرة' } },
      { at: h(-6), text: { en: 'Auto-assigned to E-Services', ar: 'أُسندت تلقائياً لقسم الخدمات الإلكترونية' } },
      { at: h(-2), text: { en: 'Root cause identified', ar: 'تحديد السبب الجذري' } },
    ],
  },
  {
    id: 12, number: 'T-2026-0412', requestType: 'service_request',
    cat1: 'ESV', cat2: 'ESV_ENH', section: 'ESV', queue: 'EITD',
    title: { en: 'Add Arabic-first language toggle to patient portal home screen', ar: 'إضافة مبدّل لغة يبدأ بالعربية في الشاشة الرئيسية لبوابة المراجعين' },
    desc: { en: 'Most patients switch to Arabic manually every visit. Requesting the portal remember language preference and default new sessions to Arabic for KSA-based devices.', ar: 'يقوم معظم المراجعين بتبديل اللغة يدوياً إلى العربية في كل زيارة. المطلوب أن تتذكر البوابة تفضيل اللغة وتجعل العربية الافتراضية للأجهزة داخل المملكة.' },
    requester: 12, dept: 'EHRD',
    priority: 'P3', status: 'pending_approval', assignee: null,
    createdAt: d(-1), respDue: d(1), resDue: d(3),
    approval: { required: true, approver: 13, state: 'pending' },
    reassign: null, comments: [],
    history: [
      { at: d(-1), text: { en: 'Ticket created', ar: 'أُنشئت التذكرة' } },
      { at: d(-1), text: { en: 'Routed for approval — Enhancement requires sign-off', ar: 'أُحيلت للموافقة — التحسين يتطلب اعتماداً' } },
    ],
  },
  {
    id: 13, number: 'T-2026-0413', requestType: 'service_request',
    cat1: 'APPDEV', cat2: 'APPDEV_BUG', section: 'APPDEV', queue: 'EITD',
    title: { en: 'Patient portal appointment validation error', ar: 'خطأ تحقق في حجز مواعيد بوابة المراجعين' },
    desc: { en: 'Booking a follow-up appointment via the patient portal throws a validation error when the selected date falls on a public holiday; the calendar should simply hide those days.', ar: 'يظهر خطأ تحقق عند حجز موعد متابعة عبر بوابة المراجعين إذا وقع التاريخ المختار في عطلة رسمية؛ يجب أن يُخفي التقويم هذه الأيام ببساطة.' },
    requester: 2, dept: 'ONSD',
    priority: 'P3', status: 'in_progress', assignee: 39,
    createdAt: h(-10), respDue: h(-8), resDue: h(14),
    approval: null, reassign: null,
    comments: [
      { by: 39, at: h(-3), text: { en: 'Root cause found — holiday calendar not excluded from the date picker validation. Fix ready, testing before release.', ar: 'تحديد السبب — تقويم العطلات غير مستبعد من التحقق في منتقي التاريخ. الإصلاح جاهز وتجري تجربته قبل الإصدار.' } },
    ],
    history: [
      { at: h(-10), text: { en: 'Ticket created', ar: 'أُنشئت التذكرة' } },
      { at: h(-9), text: { en: 'Auto-assigned to Application Development', ar: 'أُسندت تلقائياً لقسم تطوير التطبيقات' } },
    ],
  },
  {
    id: 14, number: 'T-2026-0414', requestType: 'service_request',
    cat1: 'SYSAD_DC', cat2: 'SYSAD_PATCH', section: 'SYSAD', queue: 'EITD',
    title: { en: 'Server patch deployment request — ERP application server', ar: 'طلب نشر تحديث — خادم تطبيق تخطيط الموارد' },
    desc: { en: 'Vendor-recommended security patch for the D365 application server needs scheduling during the next approved maintenance window.', ar: 'يلزم جدولة تحديث أمني موصى به من المورد لخادم تطبيق D365 خلال نافذة الصيانة المعتمدة القادمة.' },
    requester: 19, dept: 'EITD',
    priority: 'P3', status: 'new', assignee: 19,
    createdAt: h(-3), respDue: h(5), resDue: h(21),
    approval: { required: true, approver: 13, state: 'pending' },
    reassign: null, comments: [],
    history: [
      { at: h(-3), text: { en: 'Ticket created', ar: 'أُنشئت التذكرة' } },
      { at: h(-3), text: { en: 'Routed for approval — server patch requires sign-off', ar: 'أُحيلت للموافقة — تحديث الخادم يتطلب اعتماداً' } },
    ],
  },
  {
    id: 15, number: 'T-2026-0415', requestType: 'service_request',
    cat1: 'SYSAD_BACKUP', cat2: 'SYSAD_RECOVERY', section: 'SYSAD', queue: 'EITD',
    title: { en: 'Restore request — reporting database (last week)', ar: 'طلب استرجاع — قاعدة بيانات التقارير (الأسبوع الماضي)' },
    desc: { en: 'A scheduled report job corrupted several tables in the reporting database. Requesting restore from last Thursday\'s full backup to a separate instance for data recovery.', ar: 'أدت وظيفة تقرير مجدولة إلى تلف عدة جداول في قاعدة بيانات التقارير. مطلوب استرجاع من النسخة الاحتياطية الكاملة ليوم الخميس الماضي إلى نسخة منفصلة لاستعادة البيانات.' },
    requester: 7, dept: 'EITD',
    priority: 'P2', status: 'in_progress', assignee: 19,
    createdAt: h(-14), respDue: h(-12), resDue: h(-6),
    approval: { required: true, approver: 13, state: 'approved', at: h(-13), by: 13 },
    reassign: null,
    comments: [
      { by: 19, at: h(-4), text: { en: 'Restore running to a scratch instance now; will hand over a data extract once verified, expected within the hour.', ar: 'الاسترجاع جارٍ الآن إلى نسخة مؤقتة؛ سيتم تسليم مستخرج للبيانات بعد التحقق خلال الساعة القادمة.' } },
    ],
    history: [
      { at: h(-14), text: { en: 'Ticket created', ar: 'أُنشئت التذكرة' } },
      { at: h(-13), text: { en: 'Approved by department head', ar: 'وافق رئيس القسم' } },
      { at: h(-12), text: { en: 'Restore started', ar: 'بدأ الاسترجاع' } },
    ],
  },
  {
    id: 16, number: 'T-2026-0416', requestType: 'service_request',
    cat1: 'HD_TICKETING', cat2: 'HD_HELPDESK', section: 'HD', queue: 'EITD',
    title: { en: 'Ticketing system SLA report missing last month\'s data', ar: 'تقرير اتفاقية مستوى الخدمة في نظام التذاكر يفتقد بيانات الشهر الماضي' },
    desc: { en: 'The monthly SLA compliance dashboard shows a gap for the previous calendar month; other months render correctly.', ar: 'لوحة مؤشر الامتثال لاتفاقية مستوى الخدمة الشهرية تُظهر فجوة للشهر التقويمي السابق؛ باقي الأشهر تظهر بشكل صحيح.' },
    requester: 37, dept: 'EITD',
    priority: 'P3', status: 'triage', assignee: 3,
    createdAt: h(-5), respDue: h(3), resDue: h(19),
    approval: null, reassign: null, comments: [],
    history: [
      { at: h(-5), text: { en: 'Ticket created', ar: 'أُنشئت التذكرة' } },
      { at: h(-5), text: { en: 'Auto-assigned to Helpdesk & End-User Support', ar: 'أُسندت تلقائياً لمكتب المساعدة' } },
    ],
  },
  {
    id: 17, number: 'T-2026-0417', requestType: 'service_request',
    cat1: 'HD_HWSW', cat2: 'HD_HWSW_LIFECYCLE', section: 'HD', queue: 'EITD',
    title: { en: 'End-of-life laptops due for replacement — Finance dept.', ar: 'حواسب محمولة منتهية الصلاحية بحاجة لاستبدال — الإدارة المالية' },
    desc: { en: '6 laptops in Finance have passed their 5-year lifecycle mark per the asset register and are showing frequent hardware faults. Requesting replacement scheduling.', ar: '٦ حواسب محمولة في الإدارة المالية تجاوزت علامة الخمس سنوات في سجل الأصول وتُظهر أعطالاً متكررة. مطلوب جدولة الاستبدال.' },
    requester: 10, dept: 'EFIN',
    priority: 'P4', status: 'new', assignee: null,
    createdAt: h(-2), respDue: h(46), resDue: h(94),
    approval: null, reassign: null, comments: [],
    history: [
      { at: h(-2), text: { en: 'Ticket created', ar: 'أُنشئت التذكرة' } },
      { at: h(-2), text: { en: 'Auto-assigned to Helpdesk & End-User Support', ar: 'أُسندت تلقائياً لمكتب المساعدة' } },
    ],
  },
  {
    id: 18, number: 'T-2026-0418', requestType: 'service_request',
    cat1: 'ITGOV_PROC', cat2: 'ITGOV_PROC_NEW', section: 'ITGOV', queue: 'EITD',
    title: { en: 'New workstation procurement request — 3 new hires', ar: 'طلب شراء محطات عمل جديدة — ٣ موظفين جدد' },
    desc: { en: '3 desktop workstations needed ahead of new hire start dates next month, per the approved IT hardware standard.', ar: 'مطلوب ٣ محطات عمل مكتبية قبل تواريخ بدء الموظفين الجدد الشهر القادم، وفق معيار الأجهزة التقنية المعتمد.' },
    requester: 12, dept: 'EHRD',
    priority: 'P4', status: 'pending_approval', assignee: null,
    createdAt: d(-3), respDue: d(3), resDue: d(7),
    approval: { required: true, approver: 13, state: 'pending' },
    reassign: null, comments: [],
    history: [
      { at: d(-3), text: { en: 'Ticket created', ar: 'أُنشئت التذكرة' } },
      { at: d(-3), text: { en: 'Routed for department-head approval', ar: 'أُحيلت لموافقة رئيس القسم' } },
    ],
  },
  {
    id: 19, number: 'T-2026-0419', requestType: 'service_request',
    cat1: 'ITGOV_LIC', cat2: 'ITGOV_LIC_RENEW', section: 'ITGOV', queue: 'EITD',
    title: { en: 'License renewal request — clinical reporting tool', ar: 'طلب تجديد ترخيص — أداة التقارير السريرية' },
    desc: { en: 'Annual license for the clinical analytics reporting tool expires in 3 weeks; renewal quote received from vendor and needs processing.', ar: 'ينتهي الترخيص السنوي لأداة تقارير التحليلات السريرية خلال ٣ أسابيع؛ وردت عرض أسعار التجديد من المورد ويلزم معالجته.' },
    requester: 7, dept: 'EITD',
    priority: 'P3', status: 'in_progress', assignee: 13,
    createdAt: d(-2), respDue: d(-1), resDue: d(5),
    approval: null, reassign: null,
    comments: [
      { by: 13, at: d(-1), text: { en: 'Renewal quote reviewed and within budget. Purchase order being raised.', ar: 'تمت مراجعة عرض التجديد وهو ضمن الميزانية. يجري إصدار أمر الشراء.' } },
    ],
    history: [
      { at: d(-2), text: { en: 'Ticket created', ar: 'أُنشئت التذكرة' } },
      { at: d(-1), text: { en: 'Work started', ar: 'بدأ العمل' } },
    ],
  },
  {
    id: 20, number: 'T-2026-0420', requestType: 'service_request',
    cat1: 'ITGOV_DR', cat2: 'ITGOV_DR_TEST', section: 'ITGOV', queue: 'EITD',
    title: { en: 'Business continuity test activity — Q3 DR drill', ar: 'نشاط اختبار استمرارية الأعمال — تمرين التعافي للربع الثالث' },
    desc: { en: 'Quarterly disaster-recovery tabletop exercise for the HIS/ERP failover scenario, per the BC/DR test schedule.', ar: 'تمرين مكتبي فصلي للتعافي من الكوارث لسيناريو التحول للنظام الصحي وتخطيط الموارد، وفق جدول اختبار استمرارية الأعمال.' },
    requester: 13, dept: 'EITD',
    priority: 'P3', status: 'resolved', assignee: 19,
    createdAt: d(-5), respDue: d(-4), resDue: d(-2),
    approval: null, reassign: null,
    comments: [
      { by: 19, at: d(-2), text: { en: 'Tabletop exercise completed with all stakeholders; findings documented and shared with ICT governance.', ar: 'اكتمل التمرين المكتبي بمشاركة جميع أصحاب المصلحة؛ وُثّقت النتائج وشُوركت مع حوكمة تقنية المعلومات.' } },
    ],
    history: [
      { at: d(-5), text: { en: 'Ticket created', ar: 'أُنشئت التذكرة' } },
      { at: d(-2), text: { en: 'Resolved', ar: 'حُلّت' } },
    ],
  },
  {
    id: 21, number: 'T-2026-0421', requestType: 'service_request',
    cat1: 'ITGOV_VENDOR', cat2: 'ITGOV_CONTRACT', section: 'ITGOV', queue: 'EITD',
    title: { en: 'Vendor contract renewal request — network hardware support', ar: 'طلب تجديد عقد مورّد — دعم أجهزة الشبكة' },
    desc: { en: 'Annual support contract for the core switch/firewall hardware expires next month; requesting renewal terms review before expiry.', ar: 'ينتهي عقد الدعم السنوي لأجهزة المفاتيح والجدار الناري الأساسية الشهر القادم؛ مطلوب مراجعة شروط التجديد قبل الانتهاء.' },
    requester: 17, dept: 'EITD',
    priority: 'P3', status: 'triage', assignee: null,
    createdAt: h(-8), respDue: h(0), resDue: h(16),
    approval: null, reassign: null, comments: [],
    history: [
      { at: h(-8), text: { en: 'Ticket created', ar: 'أُنشئت التذكرة' } },
    ],
  },
  {
    id: 22, number: 'T-2026-0422', requestType: 'service_request',
    cat1: 'ITGOV_PLAN', cat2: 'ITGOV_PLAN_ASSESS', section: 'ITGOV', queue: 'EITD',
    title: { en: 'Technology assessment request — patient portal platform', ar: 'طلب تقييم تقني — منصة بوابة المراجعين' },
    desc: { en: 'Requesting a feasibility assessment for consolidating the patient portal and mobile app onto a single platform, to inform next year\'s roadmap.', ar: 'مطلوب تقييم جدوى لدمج بوابة المراجعين وتطبيق الجوال في منصة واحدة، لتوجيه خارطة الطريق للعام القادم.' },
    requester: 22, dept: 'EITD',
    priority: 'P4', status: 'new', assignee: null,
    createdAt: h(-1), respDue: h(47), resDue: h(95),
    approval: null, reassign: null, comments: [],
    history: [
      { at: h(-1), text: { en: 'Ticket created', ar: 'أُنشئت التذكرة' } },
    ],
  },
];

// ------------------------------------------------------------------- projects
// Migrated from the live ICT ERP portfolio tracker (owner's Excel, Aug 2026).
// legacy = original "Project No". completion is the tracked %, independent of
// board tasks. level = current delivery stage. Health is computed in the UI.
export const PROJECTS = [
  {
    id: 1, legacy: 7, code: 'SBAHC-2026-0007', dept: 'EITD', owner: 7, stakeholder: 'Rahul',
    name: { en: 'D365 AI Integration (Phase 1)', ar: 'تكامل الذكاء الاصطناعي مع D365 (المرحلة ١)' },
    status: 'in_progress', level: 'UAT', completion: 20, priority: 'medium',
    delayed: true, delayReason: { en: 'Issue with MCP tool — ticket raised with Microsoft', ar: 'مشكلة في أداة MCP — تذكرة مفتوحة مع مايكروسوفت' },
    start: '2026-01-30', team: 'Rahul + Priya',
    tasks: [
      { id: 101, col: 'done', assignee: 7, title: { en: 'AI service provisioning & connectivity', ar: 'تهيئة خدمات الذكاء الاصطناعي والاتصال' } },
      { id: 102, col: 'in_progress', assignee: 1, title: { en: 'Resolve MCP tool issue with Microsoft', ar: 'حل مشكلة أداة MCP مع مايكروسوفت' } },
      { id: 103, col: 'todo', assignee: 7, title: { en: 'UAT scenarios — finance use cases', ar: 'سيناريوهات اختبار القبول — الحالات المالية' } },
    ],
  },
  {
    id: 2, legacy: 11, code: 'SBAHC-2025-0011', dept: 'EFIN', owner: 7, stakeholder: 'Arun',
    name: { en: 'Finance Department Documentation (BRD)', ar: 'توثيق الإدارة المالية (وثيقة متطلبات الأعمال)' },
    status: 'in_progress', level: '', completion: 80, priority: 'medium',
    delayed: true, delayReason: { en: 'AP & AR activities completed; remaining sections pending', ar: 'اكتملت أنشطة الدائنين والمدينين؛ الأقسام المتبقية معلقة' },
    start: '2025-06-01', team: 'Rahul', tasks: [],
  },
  {
    id: 3, legacy: 15, code: 'SBAHC-2025-0015', dept: 'EFIN', owner: 7, stakeholder: 'Arun',
    name: { en: 'Finance BI Dashboard (Power BI)', ar: 'لوحة المؤشرات المالية (Power BI)' },
    status: 'in_progress', level: 'Live', completion: 95, priority: 'high',
    delayed: true, delayReason: { en: 'Awaiting Finance review and RCM agreement on revenue calculation', ar: 'بانتظار مراجعة المالية واتفاق إدارة الإيرادات على احتساب الإيراد' },
    start: '2025-11-01', team: 'Rahul',
    tasks: [
      { id: 301, col: 'done', assignee: 7, title: { en: 'Revenue by posting date report', ar: 'تقرير الإيراد حسب تاريخ الترحيل' } },
      { id: 302, col: 'done', assignee: 7, title: { en: 'Revenue by service date report', ar: 'تقرير الإيراد حسب تاريخ الخدمة' } },
      { id: 303, col: 'review', assignee: 10, title: { en: 'Finance & RCM validation after Project #5 closure', ar: 'اعتماد المالية والإيرادات بعد إقفال المشروع ٥' } },
    ],
  },
  {
    id: 4, legacy: 16, code: 'SBAHC-2025-0016', dept: 'EFIN', owner: 7, stakeholder: 'Arun',
    name: { en: 'Accounts Payable Re-Implementation', ar: 'إعادة تطبيق الذمم الدائنة' },
    status: 'in_progress', level: 'Live', completion: 100, priority: 'high',
    delayed: true, delayReason: { en: 'Phase 2 (vendor opening balance correction) pending with Finance', ar: 'المرحلة ٢ (تصحيح الأرصدة الافتتاحية للموردين) معلقة لدى المالية' },
    start: '2025-09-01', team: 'Rahul + Priya + Meena',
    tasks: [
      { id: 401, col: 'done', assignee: 7, title: { en: 'Phase 1 live — invoice & payment journal workflows', ar: 'المرحلة ١ مطبقة — مسارات الفواتير وقيود الدفع' } },
      { id: 402, col: 'todo', assignee: 10, title: { en: 'Phase 2 — vendor opening balance correction', ar: 'المرحلة ٢ — تصحيح الأرصدة الافتتاحية للموردين' } },
    ],
  },
  {
    id: 5, legacy: 44, code: 'SBAHC-2025-0044', dept: 'EHRD', owner: 8, stakeholder: 'Abeer',
    name: { en: 'Training Request Financial Amount', ar: 'المبلغ المالي لطلبات التدريب' },
    status: 'in_progress', level: '', completion: 100, priority: 'high',
    delayed: true, delayReason: { en: 'Change request pending management approval for payment configuration', ar: 'طلب التغيير بانتظار موافقة الإدارة على إعدادات الدفع' },
    start: '2025-01-01', team: 'Meena', tasks: [],
  },
  {
    id: 6, legacy: 62, code: 'SBAHC-2026-0062', dept: 'OSCM', owner: 7, stakeholder: 'Marlon',
    name: { en: 'Inventory Module Reimplementation', ar: 'إعادة تطبيق وحدة المخزون' },
    status: 'in_progress', level: 'UAT', completion: 55, priority: 'critical',
    delayed: false, delayReason: null,
    start: '2026-03-01', team: 'Rahul',
    tasks: [
      { id: 601, col: 'in_progress', assignee: 7, title: { en: 'Resolve recalculation blocking issue (30+ days downtime)', ar: 'حل مشكلة إعادة الاحتساب (توقف تجاوز ٣٠ يوماً)' } },
      { id: 602, col: 'todo', assignee: 7, title: { en: 'Validate new environment setup', ar: 'التحقق من تهيئة البيئة الجديدة' } },
      { id: 603, col: 'todo', assignee: 11, title: { en: 'Execute UAT with Supply Chain', ar: 'تنفيذ اختبار القبول مع سلسلة الإمداد' } },
      { id: 604, col: 'backlog', assignee: 11, title: { en: 'Business approval & go-live gate', ar: 'موافقة الأعمال وبوابة الإطلاق' } },
    ],
  },
  {
    id: 7, legacy: 66, code: 'SBAHC-2025-0066', dept: 'OSCM', owner: 7, stakeholder: 'Marlon',
    name: { en: 'GRN & Inventory Automation (Mobile WMS)', ar: 'أتمتة الاستلام والمخزون (تطبيق WMS المتنقل)' },
    status: 'suspended', level: '', completion: 100, priority: 'high',
    delayed: true, delayReason: { en: 'Suspended — resumes after Financial Integration (Project #5) closure', ar: 'معلّق — يُستأنف بعد إقفال التكامل المالي (المشروع ٥)' },
    start: '2025-07-01', team: 'Rahul & Priya', tasks: [],
  },
  {
    id: 8, legacy: 88, code: 'SBAHC-2024-0088', dept: 'PROD', owner: 7, stakeholder: 'Micheal / Majedeldeen',
    name: { en: 'Production Module — D365 × MEUI Integration', ar: 'وحدة الإنتاج — تكامل D365 مع MEUI' },
    status: 'in_progress', level: 'UAT', completion: 40, priority: 'high',
    delayed: true, delayReason: { en: 'Pending finalization by P&O stakeholder for over 2 years', ar: 'بانتظار الاستكمال من ممثل الأطراف الاصطناعية منذ أكثر من سنتين' },
    start: '2024-04-01', team: 'Rahul + HIS team + ISC',
    tasks: [
      { id: 801, col: 'in_progress', assignee: 9, title: { en: 'Finished-item integration mapping sheet', ar: 'ورقة ربط الأصناف المنتهية' } },
      { id: 802, col: 'todo', assignee: 7, title: { en: 'Stakeholder sign-off on integration scope', ar: 'اعتماد أصحاب المصلحة لنطاق التكامل' } },
    ],
  },
  {
    id: 9, legacy: 109, code: 'SBAHC-2025-0109', dept: 'OSCM', owner: 7, stakeholder: 'Marlon',
    name: { en: 'Vendor Consignment', ar: 'بضاعة الأمانة للموردين' },
    status: 'in_progress', level: 'UAT', completion: 100, priority: 'high',
    delayed: true, delayReason: { en: 'Completed & tested; SCM not responding to go-live reminders', ar: 'مكتمل ومختبر؛ سلسلة الإمداد لا تستجيب لتذكيرات الإطلاق' },
    start: '2025-11-03', team: 'Rahul', tasks: [],
  },
  {
    id: 10, legacy: 113, code: 'SBAHC-2025-0113', dept: 'EHRD', owner: 1, stakeholder: 'Ravi Menon',
    name: { en: 'HCM Enhancements 2026', ar: 'تحسينات رأس المال البشري ٢٠٢٦' },
    status: 'in_progress', level: '', completion: 100, priority: 'medium',
    delayed: true, delayReason: { en: 'Waiting HCM Director confirmation since 15 Jan 2025', ar: 'بانتظار تأكيد مدير رأس المال البشري منذ ١٥ يناير ٢٠٢٥' },
    start: '2025-12-21', team: '—', tasks: [],
  },
  {
    id: 11, legacy: 115, code: 'SBAHC-2026-0115', dept: 'EFIN', owner: 7, stakeholder: 'Arun',
    name: { en: 'AP Workflow — Microsoft License Reduction', ar: 'مسار الذمم الدائنة — تقليص تراخيص مايكروسوفت' },
    status: 'in_progress', level: '', completion: 10, priority: 'medium',
    delayed: false, delayReason: null,
    start: '2026-01-26', team: 'Rahul', tasks: [],
  },
  {
    id: 12, legacy: 117, code: 'SBAHC-2023-0117', dept: 'EFIN', owner: 7, stakeholder: 'Finance & SCM',
    name: { en: 'Fixed Asset Profiles & Balances Correction', ar: 'تصحيح ملفات وأرصدة الأصول الثابتة' },
    status: 'in_progress', level: 'UAT', completion: 25, priority: 'high',
    delayed: true, delayReason: { en: '4 months no progress from Finance; ICT solution pending Finance confirmation of balances', ar: '٤ أشهر دون تقدم من المالية؛ حل تقنية المعلومات بانتظار تأكيد المالية للأرصدة' },
    start: '2023-11-16', team: 'Rahul & Meena',
    tasks: [
      { id: 1201, col: 'in_progress', assignee: 8, title: { en: 'Reconciliation vs last physical count', ar: 'المطابقة مع آخر جرد فعلي' } },
      { id: 1202, col: 'todo', assignee: 10, title: { en: 'Finance confirmation of variances', ar: 'تأكيد المالية للفروقات' } },
    ],
  },
  {
    id: 13, legacy: 118, code: 'SBAHC-2026-0118', dept: 'EFIN', owner: 7, stakeholder: 'Arun',
    name: { en: 'Revenue Recognition by Service Date (D365×HIS)', ar: 'إثبات الإيراد بتاريخ الخدمة (تكامل D365 مع HIS)' },
    status: 'in_progress', level: 'UAT', completion: 50, priority: 'high',
    delayed: true, delayReason: { en: 'Integration enhancement in UAT', ar: 'تحسين التكامل في مرحلة اختبار القبول' },
    start: '2026-01-15', team: 'Rahul', tasks: [],
  },
  {
    id: 14, legacy: 124, code: 'SBAHC-2026-0124', dept: 'EHRD', owner: 7, stakeholder: 'HCM & Payroll Team',
    name: { en: 'HCM & Payroll Modules Enhancement', ar: 'تحسين وحدتي رأس المال البشري والرواتب' },
    status: 'in_progress', level: 'UAT', completion: 15, priority: 'medium',
    delayed: false, delayReason: null,
    start: '2026-02-01', team: 'Rahul',
    tasks: [
      { id: 1401, col: 'done', assignee: 7, title: { en: 'Requirements gathered by vendor from business users', ar: 'جمع المورد للمتطلبات من مستخدمي الأعمال' } },
      { id: 1402, col: 'todo', assignee: 12, title: { en: 'Vendor proposal → prioritize by budget', ar: 'عرض المورد ← ترتيب الأولويات حسب الميزانية' } },
    ],
  },
  {
    id: 15, legacy: 52, code: 'SBAHC-2026-0052', dept: 'EITD', owner: 7, stakeholder: 'Rahul',
    name: { en: 'Daily User Support Operations (BAU)', ar: 'عمليات الدعم اليومي للمستخدمين' },
    status: 'in_progress', level: '', completion: 100, priority: 'high',
    delayed: false, delayReason: null,
    start: '2026-02-02', team: 'Rahul + Meena', tasks: [],
  },
];
// Two extra completed projects + one not started, so every lifecycle state is
// demonstrable, and the "Completed" view has content.
PROJECTS.push(
  {
    id: 16, legacy: 31, code: 'SBAHC-2025-0031', dept: 'EFIN', owner: 7, stakeholder: 'Arun',
    name: { en: 'Bank Reconciliation Automation', ar: 'أتمتة التسوية البنكية' },
    status: 'completed', level: 'Live', completion: 100, priority: 'high',
    delayed: false, delayReason: null,
    start: '2025-03-10', team: 'Rahul + Meena', tasks: [],
    ms: [
      { en: 'Kick-off', ar: 'الانطلاق', date: '2025-03-10', st: 'done' },
      { en: 'UAT sign-off', ar: 'اعتماد اختبار القبول', date: '2025-05-20', st: 'done' },
      { en: 'Go-Live', ar: 'الإطلاق', date: '2025-06-15', st: 'done' },
    ],
  },
  {
    id: 17, legacy: 58, code: 'SBAHC-2025-0058', dept: 'OSCM', owner: 7, stakeholder: 'Marlon',
    name: { en: 'PO Approval Workflow (Phase 1)', ar: 'مسار اعتماد أوامر الشراء (المرحلة ١)' },
    status: 'completed', level: 'Live', completion: 100, priority: 'medium',
    delayed: false, delayReason: null,
    start: '2025-08-01', team: 'Rahul', tasks: [],
    ms: [
      { en: 'Kick-off', ar: 'الانطلاق', date: '2025-08-01', st: 'done' },
      { en: 'Go-Live', ar: 'الإطلاق', date: '2025-10-12', st: 'done' },
    ],
  },
  {
    id: 18, legacy: 130, code: 'SBAHC-2026-0130', dept: 'EFIN', owner: 8, stakeholder: 'Finance & SCM',
    name: { en: 'Fixed Asset Barcode Tagging', ar: 'ترميز الأصول الثابتة بالباركود' },
    status: 'not_started', level: '', completion: 0, priority: 'medium',
    delayed: false, delayReason: null,
    start: '2026-10-01', team: '—', tasks: [], ms: [],
  },
  {
    id: 19, legacy: 131, code: 'SBAHC-2026-0131', dept: 'EITD', owner: 39, stakeholder: 'Sunil Joshi',
    name: { en: 'Patient Portal Appointment Self-Service Revamp', ar: 'تطوير الخدمة الذاتية لحجز المواعيد في بوابة المراجعين' },
    status: 'in_progress', level: 'UAT', completion: 45, priority: 'high',
    delayed: false, delayReason: null,
    start: '2026-06-01', team: 'Kiran Desai',
    program: 'support',
    tasks: [
      { id: 1901, col: 'done', assignee: 39, title: { en: 'Appointment API integration with HIS scheduling', ar: 'ربط واجهة برمجية للمواعيد مع جدولة النظام الصحي' } },
      { id: 1902, col: 'in_progress', assignee: 39, title: { en: 'Rebuild appointment booking flow (mobile + web)', ar: 'إعادة بناء مسار حجز المواعيد (الجوال والويب)' } },
      { id: 1903, col: 'todo', assignee: 39, title: { en: 'Push notification reminders for upcoming appointments', ar: 'إشعارات تذكير بالمواعيد القادمة' } },
      { id: 1904, col: 'todo', assignee: 23, title: { en: 'UAT sign-off with E-Services section', ar: 'اعتماد اختبار القبول مع قسم الخدمات الإلكترونية' } },
      { id: 1905, col: 'backlog', assignee: 39, title: { en: 'Arabic RTL polish on new booking screens', ar: 'تحسين العرض بالعربية لشاشات الحجز الجديدة' } },
    ],
    ms: [
      { en: 'Kick-off', ar: 'الانطلاق', date: '2026-06-01', st: 'done' },
      { en: 'HIS scheduling API connected', ar: 'ربط واجهة جدولة النظام الصحي', date: '2026-07-10', st: 'done' },
      { en: 'Booking flow rebuild complete', ar: 'اكتمال إعادة بناء مسار الحجز', date: '2026-09-15', st: 'pending' },
      { en: 'UAT complete', ar: 'اكتمال اختبار القبول', date: '2026-10-01', st: 'pending' },
      { en: 'Go-Live', ar: 'الإطلاق', date: '2026-10-20', st: 'pending' },
    ],
  },
);

// Program tag (what kind of work) is independent of the beneficiary department
// (who it is for) — e.g. an ERP program project delivered for Finance.
const PROGRAM_MAP = {
  1: 'ai', 3: 'bi', 8: 'integration', 13: 'integration', 15: 'support', 16: 'erp', 17: 'erp', 18: 'erp',
};
export const PROGRAMS = [
  { code: 'erp', en: 'ERP (D365)', ar: 'تخطيط الموارد (D365)' },
  { code: 'bi', en: 'BI & Reporting', ar: 'ذكاء الأعمال والتقارير' },
  { code: 'integration', en: 'Integration', ar: 'التكامل' },
  { code: 'ai', en: 'AI & Automation', ar: 'الذكاء الاصطناعي والأتمتة' },
  { code: 'support', en: 'Support (BAU)', ar: 'الدعم التشغيلي' },
];
export const programName = (code, lang) => {
  const p = PROGRAMS.find((x) => x.code === code);
  return p ? (lang === 'ar' ? p.ar : p.en) : code;
};

// Milestone timelines for active projects (st: done | risk | pending).
const MS_MAP = {
  1: [
    { en: 'Kick-off', ar: 'الانطلاق', date: '2026-01-30', st: 'done' },
    { en: 'AI services connected', ar: 'ربط خدمات الذكاء الاصطناعي', date: '2026-03-15', st: 'done' },
    { en: 'MCP issue resolved', ar: 'حل مشكلة MCP', date: '2026-08-30', st: 'risk' },
    { en: 'UAT complete', ar: 'اكتمال اختبار القبول', date: '2026-10-15', st: 'pending' },
    { en: 'Go-Live', ar: 'الإطلاق', date: '2026-11-30', st: 'pending' },
  ],
  3: [
    { en: 'Kick-off', ar: 'الانطلاق', date: '2025-11-01', st: 'done' },
    { en: 'Revenue reports delivered', ar: 'تسليم تقارير الإيرادات', date: '2026-04-20', st: 'done' },
    { en: 'Finance & RCM validation', ar: 'اعتماد المالية والإيرادات', date: '2026-09-15', st: 'risk' },
    { en: 'Closure', ar: 'الإقفال', date: '2026-10-01', st: 'pending' },
  ],
  4: [
    { en: 'Kick-off', ar: 'الانطلاق', date: '2025-09-01', st: 'done' },
    { en: 'Phase 1 Go-Live', ar: 'إطلاق المرحلة ١', date: '2026-02-10', st: 'done' },
    { en: 'Phase 2 balances corrected', ar: 'تصحيح أرصدة المرحلة ٢', date: '2026-09-30', st: 'risk' },
    { en: 'Closure', ar: 'الإقفال', date: '2026-11-01', st: 'pending' },
  ],
  6: [
    { en: 'Kick-off', ar: 'الانطلاق', date: '2026-03-01', st: 'done' },
    { en: 'Recalculation fixed', ar: 'إصلاح إعادة الاحتساب', date: '2026-09-10', st: 'risk' },
    { en: 'New environment validated', ar: 'اعتماد البيئة الجديدة', date: '2026-09-25', st: 'pending' },
    { en: 'UAT complete', ar: 'اكتمال اختبار القبول', date: '2026-10-20', st: 'pending' },
    { en: 'Go-Live', ar: 'الإطلاق', date: '2026-11-10', st: 'pending' },
  ],
  8: [
    { en: 'Kick-off', ar: 'الانطلاق', date: '2024-04-01', st: 'done' },
    { en: 'Integration mapping', ar: 'ورقة الربط', date: '2026-09-18', st: 'risk' },
    { en: 'UAT complete', ar: 'اكتمال اختبار القبول', date: '2026-11-15', st: 'pending' },
    { en: 'Go-Live', ar: 'الإطلاق', date: '2026-12-20', st: 'pending' },
  ],
  9: [
    { en: 'Kick-off', ar: 'الانطلاق', date: '2025-11-03', st: 'done' },
    { en: 'Build & test complete', ar: 'اكتمال البناء والاختبار', date: '2026-05-10', st: 'done' },
    { en: 'SCM go-live decision', ar: 'قرار إطلاق سلسلة الإمداد', date: '2026-09-01', st: 'risk' },
  ],
  12: [
    { en: 'Kick-off', ar: 'الانطلاق', date: '2023-11-16', st: 'done' },
    { en: 'Reconciliation vs physical count', ar: 'المطابقة مع الجرد الفعلي', date: '2026-09-20', st: 'risk' },
    { en: 'Finance confirmation', ar: 'تأكيد المالية', date: '2026-10-15', st: 'pending' },
    { en: 'Balances corrected', ar: 'تصحيح الأرصدة', date: '2026-11-30', st: 'pending' },
  ],
  13: [
    { en: 'Kick-off', ar: 'الانطلاق', date: '2026-01-15', st: 'done' },
    { en: 'Integration build', ar: 'بناء التكامل', date: '2026-07-01', st: 'done' },
    { en: 'UAT complete', ar: 'اكتمال اختبار القبول', date: '2026-09-30', st: 'pending' },
    { en: 'Go-Live', ar: 'الإطلاق', date: '2026-11-01', st: 'pending' },
  ],
};

PROJECTS.forEach((p) => {
  if (!p.status) p.status = 'in_progress';
  p.program = p.program || PROGRAM_MAP[p.id] || 'erp';
  p.ms = p.ms || MS_MAP[p.id] || [];
  p.escalations = p.escalations || [];
});
// seeded escalation example: Vendor Consignment stuck at go-live for 3 months
PROJECTS.find((p) => p.id === 9).escalations.push({
  by: 1, at: d(-3), state: 'open',
  reason: {
    en: '100% complete and tested since May; SCM has not responded to go-live reminders for 3 months. Management decision requested.',
    ar: 'مكتمل ومختبر ١٠٠٪ منذ مايو؛ سلسلة الإمداد لم تستجب لتذكيرات الإطلاق منذ ٣ أشهر. مطلوب قرار من الإدارة.',
  },
});

export const PROJECT_STATUSES = ['not_started', 'in_progress', 'on_hold', 'suspended', 'completed'];
export const BOARD_COLS = ['backlog', 'todo', 'in_progress', 'review', 'done'];

// project health, computed: red = delayed & (critical/high) & low completion,
// or an open escalation; amber = delayed; grey = suspended/not started.
export function projectHealth(p) {
  if (p.status === 'completed') return 'green';
  if (p.status === 'suspended' || p.status === 'not_started') return 'grey';
  if (p.escalations?.some((e) => e.state === 'open')) return 'red';
  if (p.delayed && (p.priority === 'critical' || p.priority === 'high') && p.completion < 60) return 'red';
  if (p.delayed) return 'amber';
  return 'green';
}

// Delay aging buckets (ISO/PMO-style reporting): days since project start for
// delayed, non-completed projects.
export function delayAging(projects) {
  const buckets = [['0–7', 0], ['8–30', 0], ['31–60', 0], ['61–90', 0], ['90+', 0]];
  projects.filter((p) => p.delayed && p.status !== 'completed').forEach((p) => {
    const days = Math.floor((Date.now() - new Date(p.start).getTime()) / 86400e3);
    const i = days <= 7 ? 0 : days <= 30 ? 1 : days <= 60 ? 2 : days <= 90 ? 3 : 4;
    buckets[i][1] += 1;
  });
  return buckets.map(([label, value]) => ({ label, value }));
}

// -------------------------------------------------------------- notifications
export const NOTIFICATIONS = [
  { id: 1, user: 7, read: false, at: h(-1), text: { en: 'Reassignment requested on T-2026-0403 by Meena — your approval needed', ar: 'طلبت سارة إعادة إسناد T-2026-0403 — موافقتك مطلوبة' } },
  { id: 2, user: 1, read: false, at: h(-2), text: { en: 'T-2026-0404 SLA at risk — HIS pharmacy stock sync (P2)', ar: 'اتفاقية T-2026-0404 معرضة للخطر — مزامنة مخزون الصيدلية (ح٢)' } },
  { id: 3, user: 13, read: false, at: h(-25), text: { en: 'Approval requested: New ward creation — Rehabilitation Ward 5 (T-2026-0405)', ar: 'طلب موافقة: إنشاء جناح التأهيل ٥ (T-2026-0405)' } },
  { id: 4, user: 1, read: true, at: d(-1), text: { en: 'Project "Vendor Consignment" 100% complete, awaiting SCM go-live for 3 months', ar: 'مشروع «بضاعة الأمانة» مكتمل ١٠٠٪ وبانتظار إطلاق سلسلة الإمداد منذ ٣ أشهر' } },
];

// SLA compliance trend for the dashboard (last 8 weeks, % within SLA)
export const SLA_TREND = [86, 89, 84, 91, 93, 90, 94, 96];
