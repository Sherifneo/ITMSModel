-- 006: Personnel/employee number per user, from the HR directory export.
-- Nullable + unique: not every seeded account has a real HR record yet
-- (e.g. stakeholder demo accounts outside EITD), but no two real employees
-- share a number.
-- utf8mb4 everywhere (hard rule).

SET NAMES utf8mb4;

ALTER TABLE users ADD COLUMN personnel_number VARCHAR(20) NULL AFTER email;
ALTER TABLE users ADD UNIQUE KEY uq_users_personnel_number (personnel_number);
