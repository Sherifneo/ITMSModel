-- 032_task_enhancements.sql
-- 1. Allow standalone tasks
ALTER TABLE tasks
    MODIFY project_id INT NULL,
    MODIFY manager_id INT NULL;

-- 2. New task attributes
ALTER TABLE tasks
    ADD COLUMN department_code    VARCHAR(20) NULL,
    ADD COLUMN start_at           DATETIME    NULL,
    ADD COLUMN due_at             DATETIME    NULL,
    ADD COLUMN estimated_minutes  INT         NULL,
    ADD COLUMN all_day            BOOLEAN     NOT NULL DEFAULT FALSE,
    ADD COLUMN waiting_reason     ENUM('dependency','approval','information','external_party','resource','other') NULL;

-- 3. Constraints and indexes
ALTER TABLE tasks
    ADD INDEX idx_tasks_department (department_code),
    ADD INDEX idx_tasks_due (due_at);
