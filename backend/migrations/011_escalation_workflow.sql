-- 011: project escalations become actionable — explicit assignee,
-- resolution tracking, and a comment thread (mirrors task_comments).
SET NAMES utf8mb4;

ALTER TABLE project_escalations
  ADD COLUMN assigned_to INT NULL,
  ADD COLUMN resolved_at DATETIME NULL,
  ADD COLUMN resolved_by INT NULL,
  ADD CONSTRAINT fk_pe_assignee FOREIGN KEY (assigned_to) REFERENCES users(id),
  ADD CONSTRAINT fk_pe_resolver FOREIGN KEY (resolved_by) REFERENCES users(id);

CREATE TABLE IF NOT EXISTS escalation_comments (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  escalation_id INT NOT NULL,
  author_id     INT NOT NULL,
  body          TEXT NOT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ec_escalation FOREIGN KEY (escalation_id) REFERENCES project_escalations(id),
  CONSTRAINT fk_ec_author FOREIGN KEY (author_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
