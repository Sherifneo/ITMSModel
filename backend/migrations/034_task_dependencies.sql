-- 034_task_dependencies.sql
-- We already have task_dependencies from 031, with dependency_type ENUM('blocks') NOT NULL DEFAULT 'blocks'.
-- Let's modify it to include 'finish_to_start', 'start_to_start', 'finish_to_finish'.
ALTER TABLE task_dependencies
    MODIFY COLUMN dependency_type ENUM('blocks', 'finish_to_start','start_to_start','finish_to_finish') NOT NULL DEFAULT 'finish_to_start';
