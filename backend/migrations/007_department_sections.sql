-- 007: Real sections + service catalog for the 4 non-ICT departments.
-- Before this, OSPR/OSCM/ESCD/EHRD existed only as names in `departments`
-- — no sections, no categories, no agents — so any ticket routed to them
-- had nowhere to land (the T-2026-0417 bug: unassigned because its
-- section had zero agents). One section per department to start, matching
-- the EITD/ESV buildout pattern exactly.
-- utf8mb4 everywhere (hard rule).

SET NAMES utf8mb4;

INSERT IGNORE INTO sections (code, dept_code, name_en, name_ar) VALUES
  ('OSPR_FM', 'OSPR', 'Facility Management', 'إدارة المرافق'),
  ('OSCM_SC', 'OSCM', 'Supply Chain', 'سلسلة الإمداد'),
  ('ESCD_SS', 'ESCD', 'Safety & Security', 'السلامة والأمن'),
  ('EHRD_HR', 'EHRD', 'HR Services', 'خدمات الموارد البشرية');

-- ---------------------------------------------------------- OSPR: Facility Management
INSERT IGNORE INTO service_categories (code, section_code, name_en, name_ar, icon) VALUES
  ('OSPR_MAINT', 'OSPR_FM', 'Maintenance Request', 'طلب صيانة', '🔧'),
  ('OSPR_FURN', 'OSPR_FM', 'New Furniture / Equipment', 'أثاث / معدات جديدة', '🪑'),
  ('OSPR_SPACE', 'OSPR_FM', 'Space / Office Setup', 'إعداد المساحات / المكاتب', '🏢');

INSERT IGNORE INTO service_subcategories (code, category_code, name_en, name_ar, requires_approval) VALUES
  ('OSPR_MAINT_ELEC', 'OSPR_MAINT', 'Electrical', 'كهرباء', 0),
  ('OSPR_MAINT_PLUMB', 'OSPR_MAINT', 'Plumbing', 'سباكة', 0),
  ('OSPR_MAINT_HVAC', 'OSPR_MAINT', 'HVAC', 'تكييف', 0),
  ('OSPR_MAINT_GEN', 'OSPR_MAINT', 'General Maintenance', 'صيانة عامة', 0),
  ('OSPR_FURN_FURN', 'OSPR_FURN', 'Furniture', 'أثاث', 1),
  ('OSPR_FURN_EQUIP', 'OSPR_FURN', 'Equipment', 'معدات', 1),
  ('OSPR_FURN_REPL', 'OSPR_FURN', 'Replacement', 'استبدال', 1),
  ('OSPR_SPACE_NEW', 'OSPR_SPACE', 'New Office', 'مكتب جديد', 1),
  ('OSPR_SPACE_MOD', 'OSPR_SPACE', 'Office Modification', 'تعديل مكتب', 1),
  ('OSPR_SPACE_RELO', 'OSPR_SPACE', 'Relocation', 'نقل موقع', 1);

-- ---------------------------------------------------------- OSCM: Supply Chain
INSERT IGNORE INTO service_categories (code, section_code, name_en, name_ar, icon) VALUES
  ('OSCM_PURCH', 'OSCM_SC', 'Purchase Request', 'طلب شراء', '🛒'),
  ('OSCM_VENDOR', 'OSCM_SC', 'Vendor / Supplier Issue', 'مشكلة مورّد', '🚚'),
  ('OSCM_INV', 'OSCM_SC', 'Inventory / Stock Issue', 'مشكلة مخزون', '📦');

INSERT IGNORE INTO service_subcategories (code, category_code, name_en, name_ar, requires_approval) VALUES
  ('OSCM_PURCH_NEW', 'OSCM_PURCH', 'New Purchase', 'شراء جديد', 1),
  ('OSCM_PURCH_REPL', 'OSCM_PURCH', 'Replacement', 'استبدال', 1),
  ('OSCM_PURCH_URG', 'OSCM_PURCH', 'Urgent Purchase', 'شراء عاجل', 1),
  ('OSCM_VENDOR_DEL', 'OSCM_VENDOR', 'Delivery', 'تسليم', 0),
  ('OSCM_VENDOR_QUAL', 'OSCM_VENDOR', 'Quality', 'جودة', 0),
  ('OSCM_VENDOR_COMM', 'OSCM_VENDOR', 'Supplier Communication', 'تواصل مع المورّد', 0),
  ('OSCM_INV_AVAIL', 'OSCM_INV', 'Stock Availability', 'توفر المخزون', 0),
  ('OSCM_INV_DISC', 'OSCM_INV', 'Inventory Discrepancy', 'تباين في المخزون', 0),
  ('OSCM_INV_WH', 'OSCM_INV', 'Warehouse Issue', 'مشكلة مستودع', 0);

-- ---------------------------------------------------------- ESCD: Safety & Security
INSERT IGNORE INTO service_categories (code, section_code, name_en, name_ar, icon) VALUES
  ('ESCD_INCID', 'ESCD_SS', 'Safety Incident Report', 'بلاغ حادث سلامة', '🚨'),
  ('ESCD_BADGE', 'ESCD_SS', 'Access / Badge Request', 'طلب بطاقة دخول', '🪪'),
  ('ESCD_CONCERN', 'ESCD_SS', 'Security Concern', 'ملاحظة أمنية', '🛡️');

INSERT IGNORE INTO service_subcategories (code, category_code, name_en, name_ar, requires_approval) VALUES
  ('ESCD_INCID_SAFETY', 'ESCD_INCID', 'Safety Incident', 'حادث سلامة', 0),
  ('ESCD_INCID_HAZARD', 'ESCD_INCID', 'Workplace Hazard', 'خطر في مكان العمل', 0),
  ('ESCD_BADGE_NEW', 'ESCD_BADGE', 'New Badge', 'بطاقة جديدة', 1),
  ('ESCD_BADGE_REPL', 'ESCD_BADGE', 'Badge Replacement', 'استبدال بطاقة', 1),
  ('ESCD_CONCERN_ISSUE', 'ESCD_CONCERN', 'Security Issue', 'مشكلة أمنية', 0),
  ('ESCD_CONCERN_OBS', 'ESCD_CONCERN', 'Security Observation', 'ملاحظة أمنية', 0);

-- ---------------------------------------------------------- EHRD: HR Services
INSERT IGNORE INTO service_categories (code, section_code, name_en, name_ar, icon) VALUES
  ('EHRD_LEAVE', 'EHRD_HR', 'Leave / Attendance Query', 'استفسار إجازة / حضور', '🗓️'),
  ('EHRD_DOC', 'EHRD_HR', 'HR Document Request', 'طلب مستند موارد بشرية', '📄'),
  ('EHRD_POLICY', 'EHRD_HR', 'Policy Question', 'استفسار سياسة', '📋');

INSERT IGNORE INTO service_subcategories (code, category_code, name_en, name_ar, requires_approval) VALUES
  ('EHRD_LEAVE_ATT', 'EHRD_LEAVE', 'Attendance', 'حضور', 0),
  ('EHRD_LEAVE_LV', 'EHRD_LEAVE', 'Leave', 'إجازة', 0),
  ('EHRD_DOC_LETTER', 'EHRD_DOC', 'Employment Letter', 'خطاب تعريف بالعمل', 0),
  ('EHRD_DOC_OTHER', 'EHRD_DOC', 'HR Document', 'مستند موارد بشرية', 0),
  ('EHRD_POLICY_HR', 'EHRD_POLICY', 'HR Policy', 'سياسة الموارد البشرية', 0),
  ('EHRD_POLICY_GEN', 'EHRD_POLICY', 'General HR Question', 'استفسار عام للموارد البشرية', 0);
