-- 027: Rota — staff duty scheduling.
--
-- No second employee master: every assignment references
-- workforce_employees.personnel_number and resolves display data
-- (name/dept) live from that table -- no duplicated name/dept columns
-- here. No standing "supervisor" concept either -- allocated_by is a
-- plain users.id FK recorded on the assignment row itself.
--
-- Every duty stores real start/end DATETIMEs (not separate date+time
-- columns) so overnight/multi-day durations compute correctly without
-- special-casing "crosses midnight" anywhere in application code.
-- rota_date is a derived, stored convenience column (= start_datetime's
-- date) used for month/day grouping and reporting only.
--
-- utf8mb4 everywhere (hard rule). Parameterized SQL only in application code.

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS rota_locations (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  name_en    VARCHAR(190) NOT NULL,
  name_ar    VARCHAR(190) NOT NULL,
  dept_code  VARCHAR(8) NULL,
  active     TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_rl_dept FOREIGN KEY (dept_code) REFERENCES departments(code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS rota_duty_types (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  code         VARCHAR(20) NOT NULL UNIQUE,
  name_en      VARCHAR(120) NOT NULL,
  name_ar      VARCHAR(120) NOT NULL,
  color        VARCHAR(7) NULL,
  default_start_time TIME NULL,
  default_end_time   TIME NULL,
  active       TINYINT(1) NOT NULL DEFAULT 1,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Scope for a monthly schedule: one draft/published grid per
-- year+month+dept(+optional section). Publishing is a status flip, not
-- a copy, so edits after publish stay visible on the same row.
CREATE TABLE IF NOT EXISTS rota_months (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  year         SMALLINT NOT NULL,
  month        TINYINT NOT NULL,
  dept_code    VARCHAR(8) NOT NULL,
  section_code VARCHAR(20) NULL,
  status       ENUM('draft','published') NOT NULL DEFAULT 'draft',
  created_by   INT NOT NULL,
  published_at DATETIME NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_rm_dept FOREIGN KEY (dept_code) REFERENCES departments(code),
  CONSTRAINT fk_rm_creator FOREIGN KEY (created_by) REFERENCES users(id),
  UNIQUE KEY uq_rm_scope (year, month, dept_code, section_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS rota_assignments (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  rota_month_id    INT NOT NULL,
  personnel_number VARCHAR(30) NOT NULL,
  duty_type_id     INT NOT NULL,
  location_id      INT NULL,
  start_datetime   DATETIME NOT NULL,
  end_datetime     DATETIME NOT NULL,
  -- Computed at write time from start/end, not hand-entered -- avoids a
  -- second source of truth that could disagree with the actual duty span.
  scheduled_hours  DECIMAL(5,2) NOT NULL,
  rota_date        DATE NOT NULL,
  status           ENUM('scheduled','cancelled') NOT NULL DEFAULT 'scheduled',
  allocated_by     INT NOT NULL,
  notes            VARCHAR(500) NULL,
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ra_month FOREIGN KEY (rota_month_id) REFERENCES rota_months(id),
  CONSTRAINT fk_ra_employee FOREIGN KEY (personnel_number) REFERENCES workforce_employees(personnel_number),
  CONSTRAINT fk_ra_duty_type FOREIGN KEY (duty_type_id) REFERENCES rota_duty_types(id),
  CONSTRAINT fk_ra_location FOREIGN KEY (location_id) REFERENCES rota_locations(id),
  CONSTRAINT fk_ra_allocator FOREIGN KEY (allocated_by) REFERENCES users(id),
  CONSTRAINT chk_ra_span CHECK (end_datetime > start_datetime),
  INDEX idx_ra_month_emp (rota_month_id, personnel_number),
  INDEX idx_ra_emp_date (personnel_number, rota_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Provider-abstracted from day one (see backend/src/services/attendanceProvider.js) --
-- source distinguishes 'demo' (manually entered for this pass) from a
-- later real integration, without changing this table's shape.
CREATE TABLE IF NOT EXISTS rota_attendance (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  personnel_number VARCHAR(30) NOT NULL,
  rota_assignment_id INT NULL,
  check_in         DATETIME NULL,
  check_out        DATETIME NULL,
  actual_hours     DECIMAL(5,2) NULL,
  source           ENUM('demo','d365') NOT NULL DEFAULT 'demo',
  external_reference VARCHAR(100) NULL,
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_rat_employee FOREIGN KEY (personnel_number) REFERENCES workforce_employees(personnel_number),
  CONSTRAINT fk_rat_assignment FOREIGN KEY (rota_assignment_id) REFERENCES rota_assignments(id),
  INDEX idx_rat_emp (personnel_number)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Starter duty types so the monthly grid isn't empty before an admin
-- configures anything -- a common hospital rota shape, not exhaustive.
INSERT IGNORE INTO rota_duty_types (code, name_en, name_ar, color, default_start_time, default_end_time) VALUES
  ('MORNING', 'Morning', 'صباحي', '#4f7cff', '08:00:00', '16:00:00'),
  ('EVENING', 'Evening', 'مسائي', '#ff9f4f', '16:00:00', '00:00:00'),
  ('NIGHT',   'Night',   'ليلي',   '#7a5cff', '00:00:00', '08:00:00'),
  ('ON_CALL', 'On Call', 'مناوبة احتياطية', '#5cbf7a', NULL, NULL),
  ('LEAVE',   'Leave',   'إجازة',  '#9a9a9a', NULL, NULL);
