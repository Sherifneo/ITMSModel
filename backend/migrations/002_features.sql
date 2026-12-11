-- 002: Teams module, project description/team link, task history.
-- The runner (migrate.js) records each file in schema_migrations and never
-- re-applies it, so plain ALTER TABLE ... ADD COLUMN is safe here and matches
-- the existing project convention (no information_schema guards needed).
-- utf8mb4 everywhere (hard rule).

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS teams (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  name_en    VARCHAR(160) NOT NULL,
  name_ar    VARCHAR(160) NOT NULL,
  dept_code  VARCHAR(8) NULL,
  created_by INT NULL,
  active     TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_team_dept FOREIGN KEY (dept_code) REFERENCES departments(code),
  CONSTRAINT fk_team_creator FOREIGN KEY (created_by) REFERENCES users(id),
  INDEX idx_team_dept (dept_code, active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS team_members (
  team_id      INT NOT NULL,
  user_id      INT NOT NULL,
  role_in_team VARCHAR(80) NULL,
  added_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (team_id, user_id),
  CONSTRAINT fk_tm_team FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE,
  CONSTRAINT fk_tm_user FOREIGN KEY (user_id) REFERENCES users(id),
  INDEX idx_tm_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Task provenance, mirroring ticket_history (assignment/move/creation trail).
CREATE TABLE IF NOT EXISTS task_history (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  task_id    INT NOT NULL,
  actor_id   INT NULL,
  event      VARCHAR(60) NOT NULL,      -- created|assigned|moved|approved|…
  detail     VARCHAR(400) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_tkh_task FOREIGN KEY (task_id) REFERENCES project_tasks(id),
  CONSTRAINT fk_tkh_actor FOREIGN KEY (actor_id) REFERENCES users(id),
  INDEX idx_tkh_task (task_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Projects: free-text brief + real team FK. team_note is kept for the already
-- seeded rows (displayed as a fallback when team_id is NULL).
ALTER TABLE projects ADD COLUMN description TEXT NULL AFTER name_ar;
ALTER TABLE projects ADD COLUMN team_id INT NULL AFTER team_note;
ALTER TABLE projects ADD CONSTRAINT fk_p_team FOREIGN KEY (team_id) REFERENCES teams(id);
