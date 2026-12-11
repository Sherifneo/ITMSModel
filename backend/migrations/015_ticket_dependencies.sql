-- 015: Ticket dependency hand-off, redesigned as an escalation-style
-- sub-record on the parent ticket instead of spinning up a whole new
-- child ticket. Mirrors project_escalations / escalation_comments exactly
-- (same shape, same assign/comment/resolve workflow) so the frontend can
-- reuse that already-proven pattern rather than a bespoke one.
--
-- Supersedes the earlier parent_ticket_id/dependency_note child-ticket
-- approach (migration 005) — that FK/columns are left in place (existing
-- historical tickets keep their data) but the workflow no longer creates
-- new rows through it; new dependencies go through ticket_dependencies.
--
-- utf8mb4 everywhere (hard rule).

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS ticket_dependencies (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  ticket_id     INT NOT NULL,
  raised_by     INT NOT NULL,
  dept_code     VARCHAR(8) NOT NULL,
  section_code  VARCHAR(8) NOT NULL,
  note          VARCHAR(400) NOT NULL,
  state         ENUM('open','closed') NOT NULL DEFAULT 'open',
  assigned_to   INT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resolved_at   DATETIME NULL,
  resolved_by   INT NULL,
  CONSTRAINT fk_td_ticket FOREIGN KEY (ticket_id) REFERENCES tickets(id),
  CONSTRAINT fk_td_raised_by FOREIGN KEY (raised_by) REFERENCES users(id),
  CONSTRAINT fk_td_dept FOREIGN KEY (dept_code) REFERENCES departments(code),
  CONSTRAINT fk_td_section FOREIGN KEY (section_code) REFERENCES sections(code),
  CONSTRAINT fk_td_assigned_to FOREIGN KEY (assigned_to) REFERENCES users(id),
  CONSTRAINT fk_td_resolved_by FOREIGN KEY (resolved_by) REFERENCES users(id),
  INDEX idx_td_ticket (ticket_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ticket_dependency_comments (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  dependency_id  INT NOT NULL,
  author_id      INT NOT NULL,
  body           VARCHAR(2000) NOT NULL,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_tdc_dependency FOREIGN KEY (dependency_id) REFERENCES ticket_dependencies(id),
  CONSTRAINT fk_tdc_author FOREIGN KEY (author_id) REFERENCES users(id),
  INDEX idx_tdc_dependency (dependency_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
