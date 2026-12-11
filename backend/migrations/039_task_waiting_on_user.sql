-- 039: Add waiting_on_user_id to tasks

SET NAMES utf8mb4;

ALTER TABLE tasks 
ADD COLUMN waiting_on_user_id INT NULL AFTER waiting_reason_text,
ADD CONSTRAINT fk_tms_t_waiting_on FOREIGN KEY (waiting_on_user_id) REFERENCES users(id);
