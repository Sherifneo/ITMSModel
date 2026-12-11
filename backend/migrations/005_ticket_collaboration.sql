-- 005: Cross-department ticket collaboration.
-- (a) Dependency handoff: a ticket can spin off a child ticket owned by
--     another section; the child's resolution auto-notifies/reopens the
--     parent. One parent per child (self-referencing FK on tickets, same
--     nullable-column shape as the existing linked_project_id).
-- (b) Cross-department claim: reuses the existing polymorphic approvals
--     table with a new kind, plus the extra context columns a claim needs
--     that a plain reassignment doesn't (which section is claiming it).
-- (c) SLA-breach escalation log, mirroring project_escalations but scoped
--     to tickets and guarded against re-escalating the same breach twice.
-- The runner (migrate.js) records each file in schema_migrations and never
-- re-applies it, so plain ALTER TABLE / CREATE TABLE is safe here.
-- utf8mb4 everywhere (hard rule).

SET NAMES utf8mb4;

ALTER TABLE tickets ADD COLUMN parent_ticket_id INT NULL AFTER linked_project_id;
ALTER TABLE tickets ADD COLUMN dependency_note VARCHAR(400) NULL AFTER parent_ticket_id;
ALTER TABLE tickets ADD CONSTRAINT fk_t_parent FOREIGN KEY (parent_ticket_id) REFERENCES tickets(id);
ALTER TABLE tickets ADD INDEX idx_t_parent (parent_ticket_id);

ALTER TABLE approvals MODIFY COLUMN kind ENUM('ticket','reassignment','task_review','dept_claim') NOT NULL;
ALTER TABLE approvals ADD COLUMN target_section_code VARCHAR(8) NULL AFTER approver_id;
ALTER TABLE approvals ADD COLUMN claim_scope VARCHAR(400) NULL AFTER target_section_code;
ALTER TABLE approvals ADD CONSTRAINT fk_ap_target_section FOREIGN KEY (target_section_code) REFERENCES sections(code);

CREATE TABLE IF NOT EXISTS ticket_escalations (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  ticket_id    INT NOT NULL,
  severity     ENUM('response','resolution') NOT NULL,
  escalated_to INT NOT NULL,
  reason       VARCHAR(400) NOT NULL,
  state        ENUM('open','closed') NOT NULL DEFAULT 'open',
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_te_ticket FOREIGN KEY (ticket_id) REFERENCES tickets(id),
  CONSTRAINT fk_te_user FOREIGN KEY (escalated_to) REFERENCES users(id),
  UNIQUE KEY uq_te_ticket_severity (ticket_id, severity),
  INDEX idx_te_ticket (ticket_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
