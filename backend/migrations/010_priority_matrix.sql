-- 010: Priority = Impact x Urgency matrix, admin-editable. Seeds the exact
-- values already live in frontend/src/data.js's PRIORITY_MATRIX — no
-- behavior change on first deploy, just makes it DB-backed and editable.
SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS priority_matrix (
  impact   TINYINT NOT NULL,      -- 1=high, 2=medium, 3=low
  urgency  TINYINT NOT NULL,      -- 1=high, 2=medium, 3=low
  priority ENUM('P1','P2','P3','P4') NOT NULL,
  PRIMARY KEY (impact, urgency)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO priority_matrix (impact, urgency, priority) VALUES
  (1,1,'P1'),(1,2,'P2'),(2,1,'P2'),
  (1,3,'P3'),(2,2,'P3'),(3,1,'P3'),
  (2,3,'P4'),(3,2,'P4'),(3,3,'P4');
