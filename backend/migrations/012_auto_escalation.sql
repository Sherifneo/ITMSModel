ALTER TABLE project_escalations
  ADD COLUMN trigger_type ENUM('manual','overdue') NOT NULL DEFAULT 'manual';

CREATE TABLE IF NOT EXISTS escalation_team_members (
  user_id    INT PRIMARY KEY,
  added_by   INT NOT NULL,
  added_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_etm_user FOREIGN KEY (user_id) REFERENCES users(id),
  CONSTRAINT fk_etm_added_by FOREIGN KEY (added_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
