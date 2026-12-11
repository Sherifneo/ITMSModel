-- 022: Project governance tracking — Risks, Issues, Actions, Decisions,
-- Change Requests. Fully greenfield (no prior tables existed for any of
-- these). All five share one shape (belongs to a project, has an owner,
-- a status, free-text fields, created/resolved timestamps), so they're
-- built as one connected batch rather than five one-off features.
--
-- Change Requests reuse the existing polymorphic `approvals` table with
-- a new kind='change_request', mirroring how task_review/dept_claim
-- already work — no separate approval mechanism invented for this one
-- entity. Risk score is NOT stored (probability x impact computed at
-- read time) to avoid it drifting out of sync if either input changes.
-- utf8mb4 everywhere (hard rule).

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS project_risks (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  project_id    INT NOT NULL,
  title         VARCHAR(300) NOT NULL,
  description   TEXT NULL,
  probability   ENUM('low','medium','high') NOT NULL DEFAULT 'medium',
  impact        ENUM('low','medium','high') NOT NULL DEFAULT 'medium',
  owner_id      INT NOT NULL,
  mitigation    TEXT NULL,
  contingency   TEXT NULL,
  status        ENUM('open','mitigated','closed') NOT NULL DEFAULT 'open',
  created_by    INT NOT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_pr_project FOREIGN KEY (project_id) REFERENCES projects(id),
  CONSTRAINT fk_pr_owner FOREIGN KEY (owner_id) REFERENCES users(id),
  CONSTRAINT fk_pr_created_by FOREIGN KEY (created_by) REFERENCES users(id),
  INDEX idx_pr_project (project_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS project_issues (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  project_id    INT NOT NULL,
  title         VARCHAR(300) NOT NULL,
  description   TEXT NULL,
  severity      ENUM('low','medium','high','critical') NOT NULL DEFAULT 'medium',
  impact        TEXT NULL,
  owner_id      INT NOT NULL,
  due_date      DATE NULL,
  status        ENUM('open','in_progress','resolved','closed') NOT NULL DEFAULT 'open',
  resolution    TEXT NULL,
  related_risk_id INT NULL,
  created_by    INT NOT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resolved_at   DATETIME NULL,
  CONSTRAINT fk_pi_project FOREIGN KEY (project_id) REFERENCES projects(id),
  CONSTRAINT fk_pi_owner FOREIGN KEY (owner_id) REFERENCES users(id),
  CONSTRAINT fk_pi_created_by FOREIGN KEY (created_by) REFERENCES users(id),
  CONSTRAINT fk_pi_risk FOREIGN KEY (related_risk_id) REFERENCES project_risks(id),
  INDEX idx_pi_project (project_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS project_decisions (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  project_id     INT NOT NULL,
  decision       VARCHAR(400) NOT NULL,
  decided_on     DATE NOT NULL,
  decision_maker_id INT NOT NULL,
  rationale      TEXT NULL,
  impact         TEXT NULL,
  related_issue_id INT NULL,
  created_by     INT NOT NULL,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_pdec_project FOREIGN KEY (project_id) REFERENCES projects(id),
  CONSTRAINT fk_pdec_maker FOREIGN KEY (decision_maker_id) REFERENCES users(id),
  CONSTRAINT fk_pdec_created_by FOREIGN KEY (created_by) REFERENCES users(id),
  CONSTRAINT fk_pdec_issue FOREIGN KEY (related_issue_id) REFERENCES project_issues(id),
  INDEX idx_pdec_project (project_id, decided_on)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Actions can originate from a risk, issue, decision, or nothing in
-- particular (a plain meeting/status-update action item) — source_kind +
-- source_id is a loose polymorphic reference (no single FK possible
-- across three different tables), same pattern approvals.entity_id
-- already uses for kind-scoped polymorphism elsewhere in this schema.
CREATE TABLE IF NOT EXISTS project_actions (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  project_id    INT NOT NULL,
  action        VARCHAR(400) NOT NULL,
  owner_id      INT NOT NULL,
  due_date      DATE NULL,
  priority      ENUM('low','medium','high') NOT NULL DEFAULT 'medium',
  status        ENUM('open','in_progress','done','cancelled') NOT NULL DEFAULT 'open',
  source_kind   ENUM('meeting','risk','issue','decision','status_update') NULL,
  source_id     INT NULL,
  created_by    INT NOT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at  DATETIME NULL,
  CONSTRAINT fk_pa_project FOREIGN KEY (project_id) REFERENCES projects(id),
  CONSTRAINT fk_pa_owner FOREIGN KEY (owner_id) REFERENCES users(id),
  CONSTRAINT fk_pa_created_by FOREIGN KEY (created_by) REFERENCES users(id),
  INDEX idx_pa_project (project_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS project_change_requests (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  project_id      INT NOT NULL,
  title           VARCHAR(300) NOT NULL,
  description     TEXT NULL,
  reason          TEXT NULL,
  scope_impact    TEXT NULL,
  schedule_impact TEXT NULL,
  cost_impact     TEXT NULL,
  resource_impact TEXT NULL,
  risk_impact     TEXT NULL,
  recommendation  TEXT NULL,
  status          ENUM('draft','submitted','approved','rejected','implemented') NOT NULL DEFAULT 'draft',
  requested_by    INT NOT NULL,
  created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  implemented_at  DATETIME NULL,
  CONSTRAINT fk_pcr_project FOREIGN KEY (project_id) REFERENCES projects(id),
  CONSTRAINT fk_pcr_requester FOREIGN KEY (requested_by) REFERENCES users(id),
  INDEX idx_pcr_project (project_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Change Requests route through the existing approvals table once
-- submitted, same as task_review/dept_claim — entity_id points at
-- project_change_requests.id.
ALTER TABLE approvals MODIFY COLUMN kind ENUM('ticket','reassignment','task_review','dept_claim','change_request') NOT NULL;
