-- 008: ICT service catalog restructured by real system ownership.
-- ERP/D365 gains Change Request (moved from E-Services), HR Self-Service,
-- Vendor Self-Service. HIS gains Insurance Claims and broader clinical
-- coverage. E-Services loses Change Request, gains Website/Policy. New
-- System Administration section (SharePoint/Azure/Active Directory).
-- No seeded tickets reference ESV_CHANGE (confirmed by repo-wide search
-- before writing this migration), so the move needs no ticket backfill.
-- One section_manager per EITD section, so approval routing (and the new
-- ticket-creation approver preview) resolves to a real per-system owner
-- instead of always falling back to the department-level ICT Director.
-- utf8mb4 everywhere (hard rule).

SET NAMES utf8mb4;

INSERT IGNORE INTO sections (code, dept_code, name_en, name_ar) VALUES
  ('SYSAD', 'EITD', 'System Administration', 'إدارة الأنظمة');

-- ---------------------------------------------------------- ERP (D365)
INSERT IGNORE INTO service_categories (code, section_code, name_en, name_ar, icon) VALUES
  ('ERP_CHANGE', 'ERP', 'Change Request', 'طلب تغيير', '🔁'),
  ('ERP_HR_SELF', 'ERP', 'HR Self-Service', 'الخدمة الذاتية للموارد البشرية', '🧑‍💼'),
  ('ERP_VENDOR_SELF', 'ERP', 'Vendor Self-Service', 'الخدمة الذاتية للموردين', '🤝');

INSERT IGNORE INTO service_subcategories (code, category_code, name_en, name_ar, requires_approval) VALUES
  ('ERP_CHANGE_CONFIG', 'ERP_CHANGE', 'Configuration Change', 'تغيير إعدادات', 1),
  ('ERP_CHANGE_PROC', 'ERP_CHANGE', 'Process Change', 'تغيير إجراء', 1),
  ('ERP_CHANGE_FORM', 'ERP_CHANGE', 'Report / Form Change', 'تغيير تقرير / نموذج', 1),
  ('ERP_CHANGE_INTEG', 'ERP_CHANGE', 'Integration Change', 'تغيير تكامل', 1),
  ('ERP_HR_PAYSLIP', 'ERP_HR_SELF', 'Payslip / Payroll Access', 'الوصول لقسيمة الراتب', 0),
  ('ERP_HR_LEAVE', 'ERP_HR_SELF', 'Leave Request', 'طلب إجازة', 0),
  ('ERP_HR_DATA', 'ERP_HR_SELF', 'Employee Data Update', 'تحديث بيانات الموظف', 0),
  ('ERP_VEND_PORTAL', 'ERP_VENDOR_SELF', 'Vendor Portal Access', 'الوصول لبوابة الموردين', 0),
  ('ERP_VEND_REG', 'ERP_VENDOR_SELF', 'Vendor Registration', 'تسجيل مورّد', 0),
  ('ERP_VEND_PAY', 'ERP_VENDOR_SELF', 'Payment Status Inquiry', 'استفسار حالة الدفع', 0);

-- ---------------------------------------------------------- HIS
INSERT IGNORE INTO service_categories (code, section_code, name_en, name_ar, icon) VALUES
  ('HIS_INSURANCE', 'HIS', 'Insurance Claims', 'مطالبات التأمين', '🧾'),
  ('HIS_LABRAD', 'HIS', 'Lab / Radiology Integration Issue', 'مشكلة تكامل المختبر / الأشعة', '🧪'),
  ('HIS_DOC', 'HIS', 'Clinical Documentation Issue', 'مشكلة توثيق سريري', '📝'),
  ('HIS_REG', 'HIS', 'Patient Registration Issue', 'مشكلة تسجيل مريض', '🪪');

INSERT IGNORE INTO service_subcategories (code, category_code, name_en, name_ar, requires_approval) VALUES
  ('HIS_INS_STATUS', 'HIS_INSURANCE', 'Claim Status Inquiry', 'استفسار حالة مطالبة', 0),
  ('HIS_INS_SUBMIT', 'HIS_INSURANCE', 'Claim Submission Issue', 'مشكلة تقديم مطالبة', 0),
  ('HIS_INS_LIST', 'HIS_INSURANCE', 'Claim List / Report Request', 'طلب قائمة / تقرير مطالبات', 0),
  ('HIS_LABRAD_ISSUE', 'HIS_LABRAD', 'Lab / Radiology Integration Issue', 'مشكلة تكامل المختبر / الأشعة', 0),
  ('HIS_DOC_ISSUE', 'HIS_DOC', 'Clinical Documentation Issue', 'مشكلة توثيق سريري', 0),
  ('HIS_REG_ISSUE', 'HIS_REG', 'Patient Registration Issue', 'مشكلة تسجيل مريض', 0);

-- ---------------------------------------------------------- E-Services
INSERT IGNORE INTO service_categories (code, section_code, name_en, name_ar, icon) VALUES
  ('ESV_WEB', 'ESV', 'Website Issue', 'مشكلة موقع إلكتروني', '🖥️'),
  ('ESV_POLICY', 'ESV', 'IT / Corporate Policy Question', 'استفسار سياسة تقنية / مؤسسية', '📘');

INSERT IGNORE INTO service_subcategories (code, category_code, name_en, name_ar, requires_approval) VALUES
  ('ESV_WEB_ERROR', 'ESV_WEB', 'Website Error', 'خطأ في الموقع', 0),
  ('ESV_WEB_CONTENT', 'ESV_WEB', 'Content Issue', 'مشكلة محتوى', 0),
  ('ESV_WEB_ACCESS', 'ESV_WEB', 'Website Access', 'الوصول للموقع', 0),
  ('ESV_POLICY_CLARIFY', 'ESV_POLICY', 'Policy Clarification', 'توضيح سياسة', 0),
  ('ESV_POLICY_REQ', 'ESV_POLICY', 'Policy Request', 'طلب سياسة', 0);

-- Change Request now lives under ERP (D365) — deactivate the old
-- E-Services entry rather than deleting it (existing FK history/audit
-- references its code; no seeded ticket points at it, confirmed by
-- repo search, so 'active = 0' is enough to hide it from new tickets).
UPDATE service_categories SET active = 0 WHERE code = 'ESV_CHANGE';
UPDATE service_subcategories SET active = 0 WHERE category_code = 'ESV_CHANGE';

-- ---------------------------------------------------------- System Administration
INSERT IGNORE INTO service_categories (code, section_code, name_en, name_ar, icon) VALUES
  ('SYSAD_ACCESS', 'SYSAD', 'System Administration Access & Cloud Services', 'صلاحيات إدارة الأنظمة والخدمات السحابية', '🛠️');

INSERT IGNORE INTO service_subcategories (code, category_code, name_en, name_ar, requires_approval) VALUES
  ('SYSAD_SHAREPOINT', 'SYSAD_ACCESS', 'SharePoint Access / Issue', 'صلاحيات / مشكلة SharePoint', 0),
  ('SYSAD_AZURE', 'SYSAD_ACCESS', 'Azure / Cloud Service Request', 'طلب خدمة Azure / سحابية', 1),
  ('SYSAD_AD', 'SYSAD_ACCESS', 'Active Directory Account / Group Request', 'طلب حساب / مجموعة Active Directory', 1);
