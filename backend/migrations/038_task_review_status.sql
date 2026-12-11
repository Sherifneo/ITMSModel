-- 038: Task Review Status
-- Adds 'review' status to tasks table to support the new workflow pipeline.

SET NAMES utf8mb4;

ALTER TABLE tasks MODIFY status ENUM('started','in_progress','waiting','review','completed') NOT NULL DEFAULT 'started';
