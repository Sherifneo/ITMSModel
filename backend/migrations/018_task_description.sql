-- 018: Add an optional free-text description to project tasks, matching
-- the ticket creation form's title+description pair — task creation only
-- had a title until now, with nowhere to put context/instructions.

SET NAMES utf8mb4;

ALTER TABLE project_tasks ADD COLUMN description TEXT NULL AFTER title_ar;
