-- 017: Soft delete for projects and project tasks.
--
-- Every other "remove" in this app (users, departments, sections,
-- categories, subcategories, teams) is a soft toggle via an `active`
-- flag, never a real SQL DELETE — a hard delete of a project would be
-- the first-ever hard delete of a primary entity with cascading
-- dependents (tasks, milestones, escalations, documents, comments,
-- history), all of which default to FK RESTRICT. Following the app's
-- existing precedent instead: mark deleted_at, filter it out of every
-- list/detail query, never actually remove the row. Fully reversible,
-- keeps audit_logs/task_history/project_escalations intact.
--
-- A nullable DATETIME (not a boolean) matches the app's existing style
-- for this kind of state (resolved_at, closed_at, approved_at) — records
-- *when*, not just *whether*.

SET NAMES utf8mb4;

ALTER TABLE projects ADD COLUMN deleted_at DATETIME NULL AFTER created_at;
ALTER TABLE project_tasks ADD COLUMN deleted_at DATETIME NULL AFTER created_at;
