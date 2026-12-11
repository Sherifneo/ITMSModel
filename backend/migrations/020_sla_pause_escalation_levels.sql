-- 020: SLA pause/resume for waiting states, and multi-level escalation.
--
-- (a) SLA pause: today response_due/resolution_due are fixed at creation
--     and the breach check (breachedSlaFields in rules.js) never accounts
--     for time spent in on_hold/waiting_user — the countdown runs
--     unconditionally through those statuses. sla_paused_ms_total
--     accumulates elapsed pause time; sla_paused_at is set when a pause
--     starts and cleared when it ends. Breach checks subtract the
--     accumulated pause time from "now" rather than moving the due dates
--     themselves, so the due dates stay a stable historical record of
--     what was originally promised.
-- (b) Multi-level escalation: today's escalation is exactly one level
--     (UNIQUE(ticket_id, severity) — a ticket can only ever escalate once
--     per severity, ever). Adding `level` and widening the unique key to
--     (ticket_id, severity, level) lets the sweep escalate further if an
--     earlier level's escalation sits open past its configured
--     re-escalation window. escalation_levels holds that configuration
--     (which role to escalate to at each level, how many hours before
--     advancing to the next) — admin-editable, not hardcoded, mirroring
--     the existing sla_definitions/priority_matrix admin-editable pattern.
-- utf8mb4 everywhere (hard rule).

SET NAMES utf8mb4;

ALTER TABLE tickets ADD COLUMN sla_paused_at DATETIME NULL AFTER resolution_due;
ALTER TABLE tickets ADD COLUMN sla_paused_ms_total BIGINT NOT NULL DEFAULT 0 AFTER sla_paused_at;

ALTER TABLE ticket_escalations ADD COLUMN level INT NOT NULL DEFAULT 1 AFTER severity;
ALTER TABLE ticket_escalations DROP INDEX uq_te_ticket_severity;
ALTER TABLE ticket_escalations ADD UNIQUE KEY uq_te_ticket_severity_level (ticket_id, severity, level);

CREATE TABLE IF NOT EXISTS escalation_levels (
  level                    INT PRIMARY KEY,
  role                     ENUM('section_manager','dept_head','ict_manager','admin') NOT NULL,
  hours_before_next_level  DECIMAL(6,2) NULL,  -- NULL = terminal level, never auto-advances further
  UNIQUE KEY uq_el_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Default 3-level ladder (Section Manager -> Dept Head -> ICT Manager),
-- matching the role-priority order already used by the single-level sweep
-- today (approvals.js/tickets.js: ict_manager, dept_head, section_manager).
-- A 4th "Executive" level is intentionally not seeded — no such role
-- exists in the users.role enum today; admin can be used as a manual
-- stand-in via the escalation_levels admin UI without a schema change.
INSERT IGNORE INTO escalation_levels (level, role, hours_before_next_level) VALUES
  (1, 'section_manager', 24),
  (2, 'dept_head', 24),
  (3, 'ict_manager', NULL);
