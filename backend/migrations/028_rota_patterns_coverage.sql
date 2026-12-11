-- 028: Rota rework -- day-level rotating shift patterns, coverage/
-- temporary duty, manual-override tracking. Additive only: no existing
-- table/column from 027 is dropped, retyped, or renamed; every ALTER
-- adds a nullable/defaulted column, so live rota_assignments rows are
-- unaffected and default to today's exact behavior.
--
-- Day-level (not week-level) patterns: rota_pattern_days has one row per
-- (week, weekday) so each day of a rotation week can carry its own duty
-- type/location/time or be marked OFF -- hospital rotas rarely repeat
-- the same shift every day of a week.
--
-- Coverage is deliberately NOT a separate table -- a coverage duty is
-- structurally identical to a normal assignment (same overlap/rest-hour
-- validation, same grid), so it's flag columns on rota_assignments,
-- mirroring how rota_attendance.source already distinguishes provenance
-- via a flag rather than a second table per source.
--
-- All new constraint/index names checked against every name already
-- used in 027_rota.sql (fk_rl_*, fk_rm_*, uq_rm_scope, fk_ra_*,
-- idx_ra_*, fk_rat_*, idx_rat_emp) -- none collide. This exact class of
-- bug (009 vs 022 constraint-name collision) broke the live migration
-- run earlier and must not repeat.
-- utf8mb4 everywhere (hard rule). Parameterized SQL only in app code.

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS rota_patterns (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  name_en     VARCHAR(150) NOT NULL,
  name_ar     VARCHAR(150) NOT NULL,
  dept_code   VARCHAR(8) NULL,
  cycle_weeks TINYINT NOT NULL,
  active      TINYINT(1) NOT NULL DEFAULT 1,
  created_by  INT NOT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_rp_dept FOREIGN KEY (dept_code) REFERENCES departments(code),
  CONSTRAINT fk_rp_creator FOREIGN KEY (created_by) REFERENCES users(id),
  INDEX idx_rp_active (active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS rota_pattern_weeks (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  pattern_id  INT NOT NULL,
  week_number TINYINT NOT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_rpw_pattern FOREIGN KEY (pattern_id) REFERENCES rota_patterns(id) ON DELETE CASCADE,
  UNIQUE KEY uq_rpw_pattern_week (pattern_id, week_number)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- day_of_week: 1=Monday .. 7=Sunday (ISO). Non-off rows are expected
-- (application-layer, not a DB CHECK) to carry duty_type_id/start_time/
-- end_time; is_off=1 rows carry none of them.
CREATE TABLE IF NOT EXISTS rota_pattern_days (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  pattern_week_id INT NOT NULL,
  day_of_week     TINYINT NOT NULL,
  duty_type_id    INT NULL,
  location_id     INT NULL,
  start_time      TIME NULL,
  end_time        TIME NULL,
  is_off          TINYINT(1) NOT NULL DEFAULT 0,
  notes           VARCHAR(300) NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_rpd_week FOREIGN KEY (pattern_week_id) REFERENCES rota_pattern_weeks(id) ON DELETE CASCADE,
  CONSTRAINT fk_rpd_duty_type FOREIGN KEY (duty_type_id) REFERENCES rota_duty_types(id),
  CONSTRAINT fk_rpd_location FOREIGN KEY (location_id) REFERENCES rota_locations(id),
  UNIQUE KEY uq_rpd_week_day (pattern_week_id, day_of_week)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS rota_pattern_assignments (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  pattern_id       INT NOT NULL,
  personnel_number VARCHAR(20) NOT NULL,
  start_date       DATE NOT NULL,
  cycles           SMALLINT NOT NULL,
  status           ENUM('active','cancelled') NOT NULL DEFAULT 'active',
  allocated_by     INT NOT NULL,
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_rpa_pattern FOREIGN KEY (pattern_id) REFERENCES rota_patterns(id),
  CONSTRAINT fk_rpa_employee FOREIGN KEY (personnel_number) REFERENCES workforce_employees(personnel_number),
  CONSTRAINT fk_rpa_allocator FOREIGN KEY (allocated_by) REFERENCES users(id),
  INDEX idx_rpa_employee (personnel_number, start_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- pattern_assignment_id links a generated day back to its pattern run
-- (cancel-as-a-unit); is_manual_override marks a generated day that's
-- been hand-edited since, so pattern cancellation can leave it alone by
-- default rather than silently reverting a supervisor's deliberate fix.
ALTER TABLE rota_assignments
  ADD COLUMN pattern_assignment_id INT NULL AFTER notes,
  ADD COLUMN is_manual_override TINYINT(1) NOT NULL DEFAULT 0 AFTER pattern_assignment_id,
  ADD CONSTRAINT fk_ra_pattern_assignment FOREIGN KEY (pattern_assignment_id) REFERENCES rota_pattern_assignments(id),
  ADD INDEX idx_ra_pattern_assignment (pattern_assignment_id);

-- Coverage/temporary duty: flags on the same rota_assignments row, not a
-- separate table -- see file header. covers_personnel_number FKs to the
-- employee IDENTITY (not another assignment row) since the covered
-- person may have no assignment in scope at all (on leave, or outside
-- today's ONSD/EMED scope).
ALTER TABLE rota_assignments
  ADD COLUMN is_coverage TINYINT(1) NOT NULL DEFAULT 0 AFTER is_manual_override,
  ADD COLUMN covers_personnel_number VARCHAR(20) NULL AFTER is_coverage,
  ADD COLUMN coverage_reason_type ENUM('ANNUAL_LEAVE','SICK_LEAVE','TRAINING','SECONDMENT','OFF_DUTY','TEMPORARY_REASSIGNMENT','OTHER') NULL AFTER covers_personnel_number,
  ADD COLUMN coverage_reason VARCHAR(300) NULL AFTER coverage_reason_type,
  ADD COLUMN coverage_notes VARCHAR(500) NULL AFTER coverage_reason,
  ADD CONSTRAINT fk_ra_covers_employee FOREIGN KEY (covers_personnel_number) REFERENCES workforce_employees(personnel_number),
  ADD CONSTRAINT chk_ra_coverage_flag CHECK (covers_personnel_number IS NULL OR is_coverage = 1),
  ADD INDEX idx_ra_covers (covers_personnel_number);

-- Small config table (mirrors the existing escalation_levels pattern)
-- so the pattern-length safety cap is not a magic number in route code.
CREATE TABLE IF NOT EXISTS rota_config (
  config_key   VARCHAR(50) PRIMARY KEY,
  config_value VARCHAR(50) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO rota_config (config_key, config_value) VALUES
  ('max_pattern_application_weeks', '26');
