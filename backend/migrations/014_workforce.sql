-- 014: Workforce module + multi-step ticket approval chains.
--
-- Workforce is a mirror of the employee-org-data source (currently a
-- manual D365 F&O OData export; a live D365 sync is the intended eventual
-- source — see backend/src/services/d365Workforce.js). Authoritative for
-- employee identity and reporting hierarchy; PMTS workflow resolves
-- through this table via the shared helpers in backend/src/workforce.js,
-- never a second PMTS-only manager field (no users.manager_id).
-- personnel_number is INTENTIONALLY NOT UNIQUE — the source itself
-- contains legitimate duplicate rows per employee (differing only in
-- identification_number, e.g. old vs. new ID format) and must be
-- preserved as-is, not deduplicated.
--
-- utf8mb4 everywhere (hard rule).

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS workforce_employees (
  id                        INT AUTO_INCREMENT PRIMARY KEY,
  personnel_number          VARCHAR(20) NOT NULL,
  manager_personnel_number  VARCHAR(20) NULL,
  name_english              VARCHAR(190) NOT NULL,
  name_arabic               VARCHAR(190) NOT NULL,
  identification_number     VARCHAR(40) NULL,
  worker_ref                VARCHAR(40) NULL,
  cost_center               VARCHAR(20) NULL,
  -- Not present in the current source; always NULL from today's import,
  -- kept so the schema doesn't need to change when a richer source
  -- (D365 OData with these fields) arrives.
  position                  VARCHAR(190) NULL,
  job_title                 VARCHAR(190) NULL,
  department                VARCHAR(190) NULL,
  section                   VARCHAR(190) NULL,
  employment_status         VARCHAR(40) NULL,
  created_at                DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at                DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_wf_personnel_number (personnel_number),
  INDEX idx_wf_manager (manager_personnel_number),
  INDEX idx_wf_dept (department),
  INDEX idx_wf_section (section),
  INDEX idx_wf_cost_center (cost_center)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Tracks the last successful Workforce refresh (local reload today;
-- becomes the D365 sync timestamp later without a schema change).
CREATE TABLE IF NOT EXISTS workforce_sync_log (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  source        VARCHAR(40) NOT NULL,
  row_count     INT NOT NULL,
  triggered_by  INT NULL,
  started_at    DATETIME NOT NULL,
  finished_at   DATETIME NOT NULL,
  CONSTRAINT fk_wfsync_user FOREIGN KEY (triggered_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Multi-step sequential ticket approval chains. Evolves the existing
-- single-row-per-ticket `approvals` model into an ordered chain: every
-- approval-requiring ticket gets >=1 row with kind='ticket', ordered by
-- sequence_order, decided strictly in order. Step 1 is always the
-- requester's Workforce-resolved reporting manager (resolved live by
-- buildTicketApprovalChain() at ticket-creation time — no config table
-- entry needed for it). Steps 2+ come from approval_chain_steps,
-- configured per subcategory by an admin. Existing single 'ticket' rows
-- default to sequence_order=1 and keep working unchanged.
ALTER TABLE approvals ADD COLUMN sequence_order INT NOT NULL DEFAULT 1 AFTER kind;
ALTER TABLE approvals ADD COLUMN step_dept_code VARCHAR(8) NULL AFTER target_section_code;
ALTER TABLE approvals ADD CONSTRAINT fk_ap_step_dept FOREIGN KEY (step_dept_code) REFERENCES departments(code);
ALTER TABLE approvals ADD INDEX idx_ap_active (kind, entity_id, sequence_order, state);

-- Admin-configured additional chain steps, per subcategory, beyond the
-- automatic Workforce-manager step. Configured steps start at
-- step_order=2, contiguous (enforced by the route layer on delete/
-- re-sequence, since MySQL has no portable no-gaps constraint).
CREATE TABLE IF NOT EXISTS approval_chain_steps (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  subcategory_code VARCHAR(20) NOT NULL,
  step_order       INT NOT NULL,
  dept_code        VARCHAR(8) NOT NULL,
  approver_user_id INT NOT NULL,
  created_by       INT NOT NULL,
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_acs_sub FOREIGN KEY (subcategory_code) REFERENCES service_subcategories(code),
  CONSTRAINT fk_acs_dept FOREIGN KEY (dept_code) REFERENCES departments(code),
  CONSTRAINT fk_acs_approver FOREIGN KEY (approver_user_id) REFERENCES users(id),
  CONSTRAINT fk_acs_created_by FOREIGN KEY (created_by) REFERENCES users(id),
  UNIQUE KEY uq_acs_sub_order (subcategory_code, step_order),
  INDEX idx_acs_sub (subcategory_code, step_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
