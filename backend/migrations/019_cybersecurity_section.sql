-- 019: Cybersecurity as its own ICT section under EITD, distinct from
-- IT Governance & Compliance (ITGOV, which covers process/vendor/
-- licensing governance, not security operations). Follows the exact
-- pattern established in 007_department_sections.sql for the non-ICT
-- department buildout. The section's demo agent and its personnel
-- number are seeded via seed.js/seed-data.js (USERS), not here — no
-- migration in this project inserts user rows directly.
-- utf8mb4 everywhere (hard rule).

SET NAMES utf8mb4;

INSERT IGNORE INTO sections (code, dept_code, name_en, name_ar) VALUES
  ('CYBER', 'EITD', 'Cybersecurity', 'الأمن السيبراني');

INSERT IGNORE INTO service_categories (code, section_code, name_en, name_ar, icon) VALUES
  ('CYBER_SEC', 'CYBER', 'Cybersecurity Services', 'خدمات الأمن السيبراني', '🛡️');

INSERT IGNORE INTO service_subcategories (code, category_code, name_en, name_ar, requires_approval) VALUES
  ('CYBER_INCIDENT', 'CYBER_SEC', 'Security Incident', 'حادث أمني', 0),
  ('CYBER_PHISHING', 'CYBER_SEC', 'Phishing / Suspicious Email', 'تصيّد / بريد مشبوه', 0),
  ('CYBER_COMPROMISE', 'CYBER_SEC', 'Account Compromise', 'اختراق حساب', 0),
  ('CYBER_ACCESS', 'CYBER_SEC', 'Security Access Review', 'مراجعة صلاحيات أمنية', 1);
