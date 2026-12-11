-- 029: Rota demo data -- June + July 2026, Nursing (ONSD) + Medical
-- Affairs (EMED) only. All personnel numbers are resolved from real
-- workforce_employees rows via SELECT at migration-run time -- nothing
-- hardcoded, since that CSV-imported data isn't in seed-data.js. No
-- synthetic employees are created.
--
-- Demonstrates: a real 3-week day-level rotating pattern (Evening/
-- Night/Day, applied for 2 full cycles = 6 weeks, spanning June into
-- July), one coverage/temporary-duty example (a real EMED employee
-- covering another for ~5 days, annual leave), and a handful of
-- ordinary one-off duties so both months' grids aren't sparse.
-- utf8mb4 everywhere (hard rule).

SET NAMES utf8mb4;

-- A couple of realistic clinical locations, additive (INSERT IGNORE) --
-- 027's seed only covers generic MORNING/EVENING/NIGHT duty types, no
-- locations yet.
INSERT IGNORE INTO rota_locations (name_en, name_ar, dept_code) VALUES
  ('Ward 5', 'الجناح 5', 'ONSD'),
  ('ICU', 'العناية المركزة', 'ONSD'),
  ('Outpatient Clinic', 'العيادة الخارجية', 'EMED');

-- Published rota_months for both departments, both months.
INSERT IGNORE INTO rota_months (year, month, dept_code, section_code, status, created_by, published_at)
SELECT 2026, 6, 'ONSD', NULL, 'published', (SELECT id FROM users WHERE role = 'admin' ORDER BY id LIMIT 1), NOW();
INSERT IGNORE INTO rota_months (year, month, dept_code, section_code, status, created_by, published_at)
SELECT 2026, 7, 'ONSD', NULL, 'published', (SELECT id FROM users WHERE role = 'admin' ORDER BY id LIMIT 1), NOW();
INSERT IGNORE INTO rota_months (year, month, dept_code, section_code, status, created_by, published_at)
SELECT 2026, 6, 'EMED', NULL, 'published', (SELECT id FROM users WHERE role = 'admin' ORDER BY id LIMIT 1), NOW();
INSERT IGNORE INTO rota_months (year, month, dept_code, section_code, status, created_by, published_at)
SELECT 2026, 7, 'EMED', NULL, 'published', (SELECT id FROM users WHERE role = 'admin' ORDER BY id LIMIT 1), NOW();

-- 3-Week Clinical Rotation pattern: Week 1 Evening (14:00-02:00, off
-- Wed/Sat/Sun), Week 2 Night (22:00-10:00, off Thu/Fri), Week 3 Day
-- (09:00-21:00, off Sat/Sun). Duty types reuse the 5 seeded in 027
-- (MORNING/EVENING/NIGHT/ON_CALL/LEAVE); locations vary per week.
INSERT INTO rota_patterns (name_en, name_ar, dept_code, cycle_weeks, created_by)
SELECT '3-Week Clinical Rotation', 'دوام سريري دوار 3 أسابيع', 'ONSD', 3,
  (SELECT id FROM users WHERE role = 'admin' ORDER BY id LIMIT 1);
SET @pattern_id = LAST_INSERT_ID();

INSERT INTO rota_pattern_weeks (pattern_id, week_number) VALUES (@pattern_id, 1);
SET @week1_id = LAST_INSERT_ID();
INSERT INTO rota_pattern_weeks (pattern_id, week_number) VALUES (@pattern_id, 2);
SET @week2_id = LAST_INSERT_ID();
INSERT INTO rota_pattern_weeks (pattern_id, week_number) VALUES (@pattern_id, 3);
SET @week3_id = LAST_INSERT_ID();

SET @evening_duty = (SELECT id FROM rota_duty_types WHERE code = 'EVENING');
SET @night_duty = (SELECT id FROM rota_duty_types WHERE code = 'NIGHT');
SET @morning_duty = (SELECT id FROM rota_duty_types WHERE code = 'MORNING');
SET @ward5 = (SELECT id FROM rota_locations WHERE name_en = 'Ward 5');
SET @icu = (SELECT id FROM rota_locations WHERE name_en = 'ICU');

-- Week 1: Evening, Mon-Tue-Thu-Fri (off Wed/Sat/Sun), Ward 5.
INSERT INTO rota_pattern_days (pattern_week_id, day_of_week, duty_type_id, location_id, start_time, end_time, is_off) VALUES
  (@week1_id, 1, @evening_duty, @ward5, '14:00:00', '02:00:00', 0),
  (@week1_id, 2, @evening_duty, @ward5, '14:00:00', '02:00:00', 0),
  (@week1_id, 3, NULL, NULL, NULL, NULL, 1),
  (@week1_id, 4, @evening_duty, @ward5, '14:00:00', '02:00:00', 0),
  (@week1_id, 5, @evening_duty, @ward5, '14:00:00', '02:00:00', 0),
  (@week1_id, 6, NULL, NULL, NULL, NULL, 1),
  (@week1_id, 7, NULL, NULL, NULL, NULL, 1);

-- Week 2: Night, Mon-Tue-Wed-Sat-Sun (off Thu/Fri), ICU.
INSERT INTO rota_pattern_days (pattern_week_id, day_of_week, duty_type_id, location_id, start_time, end_time, is_off) VALUES
  (@week2_id, 1, @night_duty, @icu, '22:00:00', '10:00:00', 0),
  (@week2_id, 2, @night_duty, @icu, '22:00:00', '10:00:00', 0),
  (@week2_id, 3, @night_duty, @icu, '22:00:00', '10:00:00', 0),
  (@week2_id, 4, NULL, NULL, NULL, NULL, 1),
  (@week2_id, 5, NULL, NULL, NULL, NULL, 1),
  (@week2_id, 6, @night_duty, @icu, '22:00:00', '10:00:00', 0),
  (@week2_id, 7, @night_duty, @icu, '22:00:00', '10:00:00', 0);

-- Week 3: Day, Mon-Fri (off Sat/Sun), Ward 5.
INSERT INTO rota_pattern_days (pattern_week_id, day_of_week, duty_type_id, location_id, start_time, end_time, is_off) VALUES
  (@week3_id, 1, @morning_duty, @ward5, '09:00:00', '21:00:00', 0),
  (@week3_id, 2, @morning_duty, @ward5, '09:00:00', '21:00:00', 0),
  (@week3_id, 3, @morning_duty, @ward5, '09:00:00', '21:00:00', 0),
  (@week3_id, 4, @morning_duty, @ward5, '09:00:00', '21:00:00', 0),
  (@week3_id, 5, @morning_duty, @ward5, '09:00:00', '21:00:00', 0),
  (@week3_id, 6, NULL, NULL, NULL, NULL, 1),
  (@week3_id, 7, NULL, NULL, NULL, NULL, 1);

-- Apply the pattern to one real ONSD employee, 2 cycles (6 weeks)
-- starting 2026-06-01 (a Monday) -- runs through 2026-07-11, spanning
-- June into July.
SET @onsd_emp1 = (SELECT personnel_number FROM workforce_employees WHERE department_code = 'ONSD' ORDER BY personnel_number LIMIT 1);

INSERT INTO rota_pattern_assignments (pattern_id, personnel_number, start_date, cycles, allocated_by)
SELECT @pattern_id, @onsd_emp1, '2026-06-01', 2, (SELECT id FROM users WHERE role = 'admin' ORDER BY id LIMIT 1);
SET @pattern_assignment_id = LAST_INSERT_ID();

-- Generate the 42 calendar days (6 weeks x 7 days) via a numbers-table
-- join rather than a recursive CTE (MySQL 8.0+ recursive-CTE support on
-- the live Hostinger DB was not confirmed, so this avoids the
-- dependency entirely) -- a small inline derived table of 0..41.
INSERT INTO rota_assignments (
  rota_month_id, personnel_number, duty_type_id, location_id,
  start_datetime, end_datetime, scheduled_hours, rota_date, allocated_by, pattern_assignment_id
)
SELECT
  rm.id,
  @onsd_emp1,
  pd.duty_type_id,
  pd.location_id,
  CONCAT(d.the_date, ' ', pd.start_time) AS start_dt,
  CASE WHEN pd.end_time <= pd.start_time
    THEN CONCAT(DATE_ADD(d.the_date, INTERVAL 1 DAY), ' ', pd.end_time)
    ELSE CONCAT(d.the_date, ' ', pd.end_time)
  END AS end_dt,
  ROUND(TIMESTAMPDIFF(MINUTE,
    CONCAT(d.the_date, ' ', pd.start_time),
    CASE WHEN pd.end_time <= pd.start_time
      THEN CONCAT(DATE_ADD(d.the_date, INTERVAL 1 DAY), ' ', pd.end_time)
      ELSE CONCAT(d.the_date, ' ', pd.end_time)
    END) / 60.0, 2) AS hours,
  d.the_date,
  (SELECT id FROM users WHERE role = 'admin' ORDER BY id LIMIT 1),
  @pattern_assignment_id
FROM (
  SELECT DATE_ADD('2026-06-01', INTERVAL n DAY) AS the_date,
         -- week-in-cycle: 1,2,3 repeating every 7 days across the 42-day span
         (FLOOR(n / 7) % 3) + 1 AS week_number,
         -- ISO weekday of the_date (1=Mon..7=Sun); 2026-06-01 is a Monday so
         -- weekday = (n % 7) + 1 directly, no DAYOFWEEK() offset needed.
         (n % 7) + 1 AS day_of_week
  FROM (
    SELECT a.N + b.N * 10 AS n
    FROM (SELECT 0 N UNION SELECT 1 UNION SELECT 2 UNION SELECT 3 UNION SELECT 4 UNION SELECT 5 UNION SELECT 6 UNION SELECT 7 UNION SELECT 8 UNION SELECT 9) a
    CROSS JOIN (SELECT 0 N UNION SELECT 1 UNION SELECT 2 UNION SELECT 3 UNION SELECT 4) b
  ) numbers
  WHERE n < 42
) d
JOIN rota_pattern_weeks pw ON pw.pattern_id = @pattern_id AND pw.week_number = d.week_number
JOIN rota_pattern_days pd ON pd.pattern_week_id = pw.id AND pd.day_of_week = d.day_of_week AND pd.is_off = 0
JOIN rota_months rm ON rm.dept_code = 'ONSD' AND rm.section_code IS NULL
  AND rm.year = YEAR(d.the_date) AND rm.month = MONTH(d.the_date);

-- Coverage example: one real EMED employee covering another real EMED
-- employee for ~5 days in July (annual leave).
SET @emed_covering = (SELECT personnel_number FROM workforce_employees WHERE department_code = 'EMED' ORDER BY personnel_number LIMIT 1);
SET @emed_covered = (SELECT personnel_number FROM workforce_employees WHERE department_code = 'EMED' ORDER BY personnel_number LIMIT 1 OFFSET 1);
SET @emed_morning_duty = (SELECT id FROM rota_duty_types WHERE code = 'MORNING');
SET @outpatient = (SELECT id FROM rota_locations WHERE name_en = 'Outpatient Clinic');
SET @emed_july_month = (SELECT id FROM rota_months WHERE dept_code = 'EMED' AND year = 2026 AND month = 7 AND section_code IS NULL);

INSERT INTO rota_assignments (
  rota_month_id, personnel_number, duty_type_id, location_id,
  start_datetime, end_datetime, scheduled_hours, rota_date, allocated_by,
  is_coverage, covers_personnel_number, coverage_reason_type, coverage_reason, coverage_notes
)
SELECT
  @emed_july_month, @emed_covering, @emed_morning_duty, @outpatient,
  CONCAT(DATE_ADD('2026-07-06', INTERVAL n DAY), ' 09:00:00'),
  CONCAT(DATE_ADD('2026-07-06', INTERVAL n DAY), ' 17:00:00'),
  8.00,
  DATE_ADD('2026-07-06', INTERVAL n DAY),
  (SELECT id FROM users WHERE role = 'admin' ORDER BY id LIMIT 1),
  1, @emed_covered, 'ANNUAL_LEAVE', 'Covering for colleague on annual leave', 'Confirmed with department head'
FROM (SELECT 0 n UNION SELECT 1 UNION SELECT 2 UNION SELECT 3 UNION SELECT 4) days;

-- A handful of ordinary one-off duties across a few more real ONSD/EMED
-- employees so both months' grids aren't sparse outside the two
-- headline examples.
SET @onsd_emp2 = (SELECT personnel_number FROM workforce_employees WHERE department_code = 'ONSD' ORDER BY personnel_number LIMIT 1 OFFSET 1);
SET @onsd_emp3 = (SELECT personnel_number FROM workforce_employees WHERE department_code = 'ONSD' ORDER BY personnel_number LIMIT 1 OFFSET 2);
SET @emed_emp3 = (SELECT personnel_number FROM workforce_employees WHERE department_code = 'EMED' ORDER BY personnel_number LIMIT 1 OFFSET 2);
SET @oncall_duty = (SELECT id FROM rota_duty_types WHERE code = 'ON_CALL');
SET @onsd_june_month = (SELECT id FROM rota_months WHERE dept_code = 'ONSD' AND year = 2026 AND month = 6 AND section_code IS NULL);
SET @emed_june_month = (SELECT id FROM rota_months WHERE dept_code = 'EMED' AND year = 2026 AND month = 6 AND section_code IS NULL);

INSERT INTO rota_assignments (rota_month_id, personnel_number, duty_type_id, location_id, start_datetime, end_datetime, scheduled_hours, rota_date, allocated_by)
SELECT @onsd_june_month, @onsd_emp2, @morning_duty, @ward5, '2026-06-10 09:00:00', '2026-06-10 21:00:00', 12.00, '2026-06-10', (SELECT id FROM users WHERE role = 'admin' ORDER BY id LIMIT 1)
WHERE @onsd_emp2 IS NOT NULL;

INSERT INTO rota_assignments (rota_month_id, personnel_number, duty_type_id, location_id, start_datetime, end_datetime, scheduled_hours, rota_date, allocated_by)
SELECT @onsd_june_month, @onsd_emp3, @oncall_duty, NULL, '2026-06-15 00:00:00', '2026-06-16 00:00:00', 24.00, '2026-06-15', (SELECT id FROM users WHERE role = 'admin' ORDER BY id LIMIT 1)
WHERE @onsd_emp3 IS NOT NULL AND @oncall_duty IS NOT NULL;

INSERT INTO rota_assignments (rota_month_id, personnel_number, duty_type_id, location_id, start_datetime, end_datetime, scheduled_hours, rota_date, allocated_by)
SELECT @emed_june_month, @emed_emp3, @emed_morning_duty, @outpatient, '2026-06-20 09:00:00', '2026-06-20 17:00:00', 8.00, '2026-06-20', (SELECT id FROM users WHERE role = 'admin' ORDER BY id LIMIT 1)
WHERE @emed_emp3 IS NOT NULL;
