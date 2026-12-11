-- 004: E-Services category for ticket creation.
-- Adds the ESV section (under EITD, matching the other IT queues) plus the
-- E-Services service category and its five subcategories, so the ticket
-- API's category/subcategory validation (routes/tickets.js) accepts them.
-- utf8mb4 everywhere (hard rule).

SET NAMES utf8mb4;

INSERT IGNORE INTO sections (code, dept_code, name_en, name_ar)
VALUES ('ESV', 'EITD', 'E-Services', 'الخدمات الإلكترونية');

INSERT IGNORE INTO service_categories (code, section_code, name_en, name_ar, icon)
VALUES ('ESV', 'ESV', 'E-Services', 'الخدمات الإلكترونية', '🌐');

INSERT IGNORE INTO service_subcategories (code, category_code, name_en, name_ar, requires_approval) VALUES
  ('ESV_CHANGE', 'ESV', 'Change Request', 'طلب تغيير', 1),
  ('ESV_FOOD', 'ESV', 'Food Request', 'طلب وجبات', 0),
  ('ESV_MOBILE', 'ESV', 'Mobile Application Support', 'دعم تطبيق الجوال', 0),
  ('ESV_ENH', 'ESV', 'Enhancement', 'تحسين', 1),
  ('ESV_APPT', 'ESV', 'Appointment', 'موعد', 0);
