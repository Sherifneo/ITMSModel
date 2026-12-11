-- 030: Approval-gated edits to already-published rota duties.
--
-- Editing/cancelling a duty on a DRAFT month stays instant (unchanged
-- behavior). Editing/cancelling a duty on a PUBLISHED month now requires
-- one-click approval, reusing the existing approvals table/workflow the
-- app already uses for tickets/tasks/change-requests rather than a new
-- parallel mechanism -- admin is exempt (matches the existing convention
-- that admin bypasses most role/workflow gates elsewhere in this app).
--
-- payload stores the proposed new values (or a plain cancel marker) as
-- JSON rather than adding a purpose-built column per field -- this kind
-- only ever needs one shape, and JSON keeps the row-in-one-table pattern
-- (approvals already carries a few kind-specific columns for other kinds,
-- e.g. target_section_code/claim_scope for dept_claim; a single JSON
-- column is simpler here since rota_edit's shape is a full attribute set,
-- not one or two scalar fields).
-- utf8mb4 everywhere (hard rule). Additive only -- existing approvals
-- rows get payload=NULL, unaffected.

SET NAMES utf8mb4;

ALTER TABLE approvals
  MODIFY COLUMN kind ENUM('ticket','reassignment','task_review','dept_claim','change_request','rota_edit') NOT NULL;

ALTER TABLE approvals
  ADD COLUMN payload JSON NULL AFTER claim_scope;
