-- 025: Schema-driven per-service ticket fields.
--
-- Ticket creation was one generic title+description form for every
-- subcategory. subcategory_fields defines an ordered set of extra
-- fields per subcategory (label, type, required); answers are stored in
-- tickets.custom_fields as JSON keyed by field_key, rather than adding a
-- database column per possible field across every service -- that would
-- mean unbounded schema growth as more services get their own fields.
-- utf8mb4 everywhere (hard rule).

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS subcategory_fields (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  subcategory_code VARCHAR(20) NOT NULL,
  field_key        VARCHAR(60) NOT NULL,
  label_en         VARCHAR(120) NOT NULL,
  label_ar         VARCHAR(120) NOT NULL,
  field_type       ENUM('text','textarea','date','select') NOT NULL DEFAULT 'text',
  options          VARCHAR(500) NULL, -- comma-separated, only meaningful when field_type='select'
  required         TINYINT(1) NOT NULL DEFAULT 0,
  sort_order       INT NOT NULL DEFAULT 0,
  CONSTRAINT fk_scf_subcategory FOREIGN KEY (subcategory_code) REFERENCES service_subcategories(code),
  UNIQUE KEY uq_scf_sub_key (subcategory_code, field_key),
  INDEX idx_scf_sub (subcategory_code, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE tickets ADD COLUMN custom_fields JSON NULL AFTER description;

-- Representative starter configuration for the 5 services the roadmap
-- explicitly names. Every other subcategory simply has no rows here and
-- falls back to the plain title+description form (nothing changes for
-- them).
INSERT IGNORE INTO subcategory_fields (subcategory_code, field_key, label_en, label_ar, field_type, options, required, sort_order) VALUES
  -- Printer & Peripherals (NET_PRINT)
  ('NET_PRINT', 'location', 'Location', 'الموقع', 'text', NULL, 1, 1),
  ('NET_PRINT', 'printer', 'Printer', 'الطابعة', 'text', NULL, 1, 2),
  ('NET_PRINT', 'asset', 'Asset Tag', 'رقم الأصل', 'text', NULL, 0, 3),
  ('NET_PRINT', 'problem', 'Problem', 'المشكلة', 'textarea', NULL, 1, 4),

  -- ERP / D365 — Finance module (ERP_FIN)
  ('ERP_FIN', 'module', 'Module', 'الوحدة', 'text', NULL, 1, 1),
  ('ERP_FIN', 'company', 'Company', 'الشركة', 'text', NULL, 1, 2),
  ('ERP_FIN', 'screen', 'Screen / Form', 'الشاشة / النموذج', 'text', NULL, 0, 3),
  ('ERP_FIN', 'transaction', 'Transaction Reference', 'مرجع الحركة', 'text', NULL, 0, 4),
  ('ERP_FIN', 'error', 'Error Message', 'رسالة الخطأ', 'textarea', NULL, 0, 5),
  ('ERP_FIN', 'business_impact', 'Business Impact', 'الأثر على العمل', 'textarea', NULL, 1, 6),

  -- Wi-Fi / Connectivity (NET_WIFI)
  ('NET_WIFI', 'building', 'Building', 'المبنى', 'text', NULL, 1, 1),
  ('NET_WIFI', 'floor', 'Floor', 'الطابق', 'text', NULL, 0, 2),
  ('NET_WIFI', 'location', 'Location', 'الموقع', 'text', NULL, 0, 3),
  ('NET_WIFI', 'device', 'Device', 'الجهاز', 'text', NULL, 1, 4),
  ('NET_WIFI', 'ssid', 'SSID', 'اسم الشبكة', 'text', NULL, 0, 5),
  ('NET_WIFI', 'problem', 'Problem', 'المشكلة', 'textarea', NULL, 1, 6),

  -- Furniture (OSPR_FURN_FURN)
  ('OSPR_FURN_FURN', 'department', 'Department', 'الإدارة', 'text', NULL, 1, 1),
  ('OSPR_FURN_FURN', 'location', 'Location', 'الموقع', 'text', NULL, 1, 2),
  ('OSPR_FURN_FURN', 'furniture_type', 'Furniture Type', 'نوع الأثاث', 'text', NULL, 1, 3),
  ('OSPR_FURN_FURN', 'quantity', 'Quantity', 'الكمية', 'text', NULL, 1, 4),
  ('OSPR_FURN_FURN', 'reason', 'Reason', 'السبب', 'textarea', NULL, 0, 5),
  ('OSPR_FURN_FURN', 'required_date', 'Required Date', 'التاريخ المطلوب', 'date', NULL, 0, 6),

  -- HR Document (EHRD_DOC_OTHER)
  ('EHRD_DOC_OTHER', 'document_type', 'Document Type', 'نوع المستند', 'select', 'Employment Letter,Salary Certificate,Experience Letter,Other', 1, 1),
  ('EHRD_DOC_OTHER', 'purpose', 'Purpose', 'الغرض', 'text', NULL, 1, 2),
  ('EHRD_DOC_OTHER', 'required_date', 'Required Date', 'التاريخ المطلوب', 'date', NULL, 0, 3);
