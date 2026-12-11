// Seed data for the demo. The shapes below are the contract for the future
// Express/MySQL backend — keep them stable. NO patient data anywhere (hard rule).

const h = (n) => new Date(Date.now() + n * 3600e3).toISOString(); // n hours from now
const d = (n) => new Date(Date.now() + n * 86400e3).toISOString();

// ---------------------------------------------------------------- departments
// Initial/offline-fallback list. Live data replaces this via
// setDepartmentDirectory() after login (same pattern as USERS below) —
// admins can add/edit departments from Admin > Departments and the change
// is reflected everywhere immediately, since every consumer reads this
// module-level binding live rather than a snapshot taken at import time.
export let DEPARTMENTS = [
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
export function setDepartmentDirectory(rows) {
  DEPARTMENTS = rows.map((d) => ({ code: d.code, en: d.name_en, ar: d.name_ar, active: !!d.active }));
}

// ------------------------------------------------------------------- sections
// Third level of the org profile: department → section → user. Ticket routing
// and assignment control key off the section. Initial/offline-fallback list —
// see setSectionDirectory() below.
export let SECTIONS = [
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
export function setSectionDirectory(rows) {
  SECTIONS = rows.map((s) => ({ code: s.code, dept: s.dept_code, en: s.name_en, ar: s.name_ar, active: !!s.active }));
}

// ---------------------------------------------------------------------- users
// The user directory is live data from the backend (accounts sync from
// Active Directory in production). The store populates this module-level
// cache after login via setUserDirectory() so userName()/deptCode lookups
// keep working from every page without threading the directory through props.
export let USERS = [];
export function setUserDirectory(rows) {
  USERS = rows.map((u) => ({
    id: u.id, name: u.name_en, ar: u.name_ar, email: u.email, role: u.role,
    dept: u.dept_code, section: u.section_code,
    title: { en: u.title_en || '', ar: u.title_ar || '' },
  }));
}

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
// Problem/Change stay reserved (not implemented yet) per the roadmap.
export const REQUEST_TYPES = ['incident', 'service_request', 'access_request'];

// Initial/offline-fallback list — see setCategoryDirectory() below, which
// rebuilds this from the live categories+subcategories endpoints after
// login and keeps the nested `sub` shape every consumer already expects.
// ICT categories below are sourced directly from SBAHC's real "IT Service &
// Technical Catalogue v5" (Jul 2026) — kept in sync with backend/seed-data.js
// (the DB copy that actually seeds the database; this one is only the
// offline/initial fallback, see setCategoryDirectory() below). Per owner
// instruction: Business Collaboration Tool O365, integration-heavy items,
// Active Directory / AD-heavy Identity & Access, and anything under
// Security & Compliance are deliberately NOT modeled here.
export let CATEGORIES = [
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
// Consumers (e.g. the ticket-creation category picker) have never had to
// filter by `active` themselves — the static seed file only ever listed
// live categories. Keep that contract: exclude inactive categories/
// subcategories here at the source, same as the backend's own /users
// already does with `WHERE active = 1`. The Admin > Categories editing
// table reads the separate, unfiltered categoriesRaw/subcategoriesRaw
// store state instead (store.jsx), so deactivated rows stay visible and
// reactivatable there.
export function setCategoryDirectory(categoryRows, subcategoryRows) {
  CATEGORIES = categoryRows.filter((c) => c.active).map((c) => ({
    code: c.code, icon: c.icon || '', section: c.section_code, en: c.name_en, ar: c.name_ar,
    sub: subcategoryRows
      .filter((s) => s.category_code === c.code && s.active)
      .map((s) => ({ code: s.code, en: s.name_en, ar: s.name_ar, approval: !!s.requires_approval })),
  }));
}

// -------------------------------------------------------- priority & SLA
// Ticket priority: P1 Critical, P2 High, P3 Medium, P4 Low.
// Staff-created tickets are locked to P3 (Medium); department heads may raise
// to P2 (High); only admin/agents can set P1 during triage.
// Initial/offline-fallback values — see setSlaDirectory()/
// setPriorityMatrixDirectory() below, which replace these with the live,
// admin-editable values from the backend's sla_definitions/priority_matrix
// tables after login.
export let SLA = {
  P1: { response: 1, resolution: 4, clock: '24/7' },
  P2: { response: 2, resolution: 8, clock: '24/7' },
  P3: { response: 8, resolution: 24, clock: 'business' },
  P4: { response: 24, resolution: 72, clock: 'business' },
};
export function setSlaDirectory(rows) {
  const next = {};
  for (const r of rows) {
    next[r.priority] = {
      response: Number(r.response_hours), resolution: Number(r.resolution_hours),
      clock: r.clock === '24x7' ? '24/7' : 'business',
    };
  }
  SLA = next;
}

export let PRIORITY_MATRIX = {
  '1-1': 'P1', '1-2': 'P2', '2-1': 'P2',
  '1-3': 'P3', '2-2': 'P3', '3-1': 'P3',
  '2-3': 'P4', '3-2': 'P4', '3-3': 'P4',
};
export function setPriorityMatrixDirectory(rows) {
  const next = {};
  for (const r of rows) next[`${r.impact}-${r.urgency}`] = r.priority;
  PRIORITY_MATRIX = next;
}

// -------------------------------------------------------------------- tickets
// Status flow: new → triage → (pending_approval) → in_progress ⇄ waiting_user
//              ⇄ on_hold → resolved → closed
export const TICKETS = [
  {
    id: 1, number: 'T-2026-0401', requestType: 'incident',
    cat1: 'ERP', cat2: 'ERP_PR', section: 'ERP', queue: 'EITD',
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
    cat1: 'ERP', cat2: 'ERP_ESS', section: 'ERP', queue: 'EITD',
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
    cat1: 'ERP', cat2: 'ERP_ESS', section: 'ERP', queue: 'EITD',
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
    cat1: 'HIS', cat2: 'HIS_PHARM', section: 'HIS', queue: 'EITD',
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
    cat1: 'HIS', cat2: 'HIS_WARD', section: 'HIS', queue: 'EITD',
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
  { code: 'eservice', en: 'Eservice & Portals', ar: 'الخدمات الإلكترونية والبوابات' },
  { code: 'his', en: 'HIS (Clinical Systems)', ar: 'أنظمة المعلومات الصحية' },
  { code: 'network', en: 'Network & Infrastructure', ar: 'الشبكات والبنية التحتية' },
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

// ------------------------------------------------------------- role security
// Plain-language capability reference for the Admin > Security tab. Mirrors
// what each role actually unlocks in the backend (requireRole gates,
// scopeWhere/projectScope visibility, and the rules.js helpers) — this is
// documentation of existing behavior, not a live-computed permission set.
export const ROLE_CAPABILITIES = {
  admin: {
    unseeded: false,
    items: [
      { en: 'Sees every ticket, project and report system-wide, with no department or section restriction.', ar: 'يرى جميع التذاكر والمشاريع والتقارير على مستوى النظام دون قيود القسم أو الشعبة.' },
      { en: 'The only role that can edit user profiles, departments, sections and roles.', ar: 'الدور الوحيد القادر على تعديل ملفات المستخدمين والإدارات والأقسام والأدوار.' },
      { en: 'The only role with access to the Administration screen, including this Security tab.', ar: 'الدور الوحيد الذي يصل إلى شاشة الإدارة، بما فيها تبويب الأمان هذا.' },
      { en: 'Can work or reassign any ticket regardless of section, and override priority after creation.', ar: 'يمكنه العمل على أو إعادة إسناد أي تذكرة بغض النظر عن الشعبة، وتجاوز الأولوية بعد الإنشاء.' },
      { en: 'Can create projects, manage teams, and access every project’s documents.', ar: 'يمكنه إنشاء المشاريع وإدارة الفرق والوصول إلى مستندات جميع المشاريع.' },
    ],
  },
  ict_manager: {
    unseeded: true,
    items: [
      { en: 'First in line as the ticket-approval workflow contact for their department — approvals route here before Department Head or Section Manager.', ar: 'أول جهة مسؤولة عن اعتماد التذاكر في إدارته — تُوجَّه الموافقات إليه قبل رئيس القسم أو مدير الشعبة.' },
      { en: 'Full visibility on tickets and projects across the system, including internal-only comments.', ar: 'رؤية كاملة للتذاكر والمشاريع في النظام، بما في ذلك التعليقات الداخلية فقط.' },
      { en: 'Can override ticket priority, create projects, manage teams, set project milestones, and escalate projects.', ar: 'يمكنه تجاوز أولوية التذاكر، وإنشاء المشاريع، وإدارة الفرق، وتحديد معالم المشاريع، وتصعيد المشاريع.' },
      { en: 'Sees the Approvals and KPI screens.', ar: 'يرى شاشتي الموافقات ومؤشرات الأداء.' },
    ],
  },
  section_manager: {
    unseeded: false,
    items: [
      { en: 'Third-priority fallback approver — picked only if their department has no active ICT Manager or Department Head.', ar: 'موافق احتياطي بأولوية ثالثة — يُختار فقط إذا لم يكن لدى إدارته مدير تقنية معلومات أو رئيس قسم نشط.' },
      { en: 'Full visibility on tickets and projects, including internal-only comments.', ar: 'رؤية كاملة للتذاكر والمشاريع، بما في ذلك التعليقات الداخلية فقط.' },
      { en: 'Can override ticket priority, create projects, manage teams, set project milestones, and escalate projects.', ar: 'يمكنه تجاوز أولوية التذاكر، وإنشاء المشاريع، وإدارة الفرق، وتحديد معالم المشاريع، وتصعيد المشاريع.' },
      { en: 'Sees the Approvals and KPI screens.', ar: 'يرى شاشتي الموافقات ومؤشرات الأداء.' },
    ],
  },
  dept_head: {
    unseeded: false,
    items: [
      { en: 'Second-priority fallback approver — picked when their department has no active ICT Manager.', ar: 'موافق احتياطي بأولوية ثانية — يُختار عندما لا يكون لدى إدارته مدير تقنية معلومات نشط.' },
      { en: 'Sees tickets for their own department plus anything they personally requested — not the whole system.', ar: 'يرى تذاكر إدارته فقط بالإضافة إلى ما طلبه شخصياً — وليس النظام بالكامل.' },
      { en: 'Cannot see internal-only ticket comments.', ar: 'لا يمكنه رؤية التعليقات الداخلية فقط في التذاكر.' },
      { en: 'A P1 (Critical) request they raise is automatically downgraded to P2.', ar: 'يُخفَّض تلقائياً أي طلب حرج (ح١) يرفعه إلى (ح٢).' },
      { en: 'Can still override ticket priority afterward, create projects, manage teams, and escalate projects.', ar: 'يمكنه مع ذلك تجاوز أولوية التذاكر لاحقاً، وإنشاء المشاريع، وإدارة الفرق، وتصعيد المشاريع.' },
      { en: 'Sees the Approvals and KPI screens.', ar: 'يرى شاشتي الموافقات ومؤشرات الأداء.' },
    ],
  },
  agent: {
    unseeded: false,
    items: [
      { en: 'Sees tickets in their own section, plus any ticket assigned to or requested by them.', ar: 'يرى تذاكر شعبته فقط، بالإضافة إلى أي تذكرة مسندة إليه أو طلبها.' },
      { en: 'Can work or reassign tickets only within their own section.', ar: 'يمكنه العمل على التذاكر أو إعادة إسنادها ضمن شعبته فقط.' },
      { en: 'Can request to claim a ticket from another department.', ar: 'يمكنه طلب استلام تذكرة من إدارة أخرى.' },
      { en: 'Can post and see internal-only comments.', ar: 'يمكنه كتابة ورؤية التعليقات الداخلية فقط.' },
      { en: 'Cannot override ticket priority or create projects/manage teams, but can escalate a project.', ar: 'لا يمكنه تجاوز أولوية التذاكر أو إنشاء المشاريع أو إدارة الفرق، لكن يمكنه تصعيد مشروع.' },
      { en: 'Sees the KPI screen but not Approvals — never picked as a workflow approver.', ar: 'يرى شاشة مؤشرات الأداء دون الموافقات — لا يُختار أبداً كموافق في المسار.' },
    ],
  },
  staff: {
    unseeded: false,
    items: [
      { en: 'Narrowest visibility of any role — sees only tickets they personally requested.', ar: 'أضيق رؤية بين جميع الأدوار — يرى فقط التذاكر التي طلبها شخصياً.' },
      { en: 'Any ticket they raise is automatically set to P3 (Medium), regardless of what they select.', ar: 'تُضبط أي تذكرة يرفعها تلقائياً على (ح٣ متوسطة) بغض النظر عن اختياره.' },
      { en: 'Cannot see internal-only comments, override priority, create projects, or manage teams.', ar: 'لا يمكنه رؤية التعليقات الداخلية فقط، أو تجاوز الأولوية، أو إنشاء المشاريع، أو إدارة الفرق.' },
      { en: 'Does not see the Approvals or KPI screens.', ar: 'لا يرى شاشتي الموافقات ومؤشرات الأداء.' },
    ],
  },
  auditor: {
    unseeded: true,
    items: [
      { en: 'Full read visibility into tickets, projects and per-user KPI rollups — the same breadth as an ICT Manager or Section Manager.', ar: 'رؤية كاملة للاطلاع على التذاكر والمشاريع وملخصات مؤشرات أداء المستخدمين — بنفس اتساع مدير تقنية المعلومات أو مدير الشعبة.' },
      { en: 'Cannot see internal-only ticket comments.', ar: 'لا يمكنه رؤية التعليقات الداخلية فقط في التذاكر.' },
      { en: 'Cannot override priority, create projects, manage teams, or get automatic project-document access — read-only oversight only.', ar: 'لا يمكنه تجاوز الأولوية أو إنشاء المشاريع أو إدارة الفرق أو الوصول التلقائي لمستندات المشاريع — إشراف للاطلاع فقط.' },
      { en: 'Never picked as a workflow approver. Sees the KPI screen but not Approvals.', ar: 'لا يُختار أبداً كموافق في المسار. يرى شاشة مؤشرات الأداء دون الموافقات.' },
    ],
  },
};
export const ROLE_ORDER = ['admin', 'ict_manager', 'section_manager', 'dept_head', 'agent', 'staff', 'auditor'];
