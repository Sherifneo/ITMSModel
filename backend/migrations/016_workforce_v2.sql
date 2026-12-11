-- 016: Workforce v2 — full schema replacement to match the real HR export
-- (SBAHC Workforce.csv) that superseded the earlier D365 OData sample
-- file. The old schema's manager_personnel_number/worker_ref/position/
-- job_title/section/employment_status columns are dropped — the old
-- source's manager linkage has no replacement in this source (no
-- reporting-line column exists in it at all), and the other four were
-- always-null placeholders no source ever populated. department_code
-- and department_name are independent columns by design: verified NOT
-- to correspond 1:1 per row in the source, so no FK/cross-check is
-- applied between them or against `departments`.
--
-- Destructive: this DROPs and recreates workforce_employees, discarding
-- the old source's manager-linkage data permanently. workforce_employees
-- has zero FKs pointing into it from other tables (confirmed), so this
-- is structurally safe. utf8mb4 everywhere (hard rule).

SET NAMES utf8mb4;

DROP TABLE IF EXISTS workforce_employees;
CREATE TABLE workforce_employees (
  id                     INT AUTO_INCREMENT PRIMARY KEY,
  personnel_number       VARCHAR(20) NOT NULL UNIQUE,
  name_english           VARCHAR(190) NOT NULL,
  name_arabic            VARCHAR(190) NOT NULL,
  gender                 VARCHAR(20) NULL,
  department_code        VARCHAR(20) NULL,
  department_name        VARCHAR(190) NULL,
  cost_center            VARCHAR(20) NULL,
  birth_date             VARCHAR(20) NULL,   -- source format DD-MM-YYYY, stored verbatim
  education              VARCHAR(100) NULL,
  identification_type    VARCHAR(60) NULL,
  identification_number  VARCHAR(40) NULL,
  employee_group         VARCHAR(20) NULL,   -- 'Employee' | 'Non-Employee'
  empl_group             VARCHAR(60) NULL,   -- e.g. 'Shifting'
  calendar_id            VARCHAR(60) NULL,   -- e.g. 'SHIFT 24 HOURS'
  created_at             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_wf_name_en (name_english),
  INDEX idx_wf_dept_code (department_code),
  INDEX idx_wf_employee_group (employee_group),
  INDEX idx_wf_cost_center (cost_center)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- workforce_sync_log is unchanged (source-agnostic) — no action needed.
