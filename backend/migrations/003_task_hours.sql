-- 003: Sub-day effort estimate on project tasks.
-- The runner (migrate.js) records each file in schema_migrations and never
-- re-applies it, so plain ALTER TABLE ... ADD COLUMN is safe here and matches
-- the existing project convention (no information_schema guards needed).
-- utf8mb4 everywhere (hard rule).

SET NAMES utf8mb4;

-- est_days carries whole days; est_hours is the 0–23 remainder alongside it,
-- so a task can be estimated as "2 days 4 hours" rather than rounding up.
-- Nullable: every existing task keeps a days-only estimate untouched.
ALTER TABLE project_tasks ADD COLUMN est_hours INT NULL AFTER est_days;
