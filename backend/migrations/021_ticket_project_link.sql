-- 021: Ticket <-> Project linking becomes real.
--
-- tickets.linked_project_id has existed since 001_schema.sql but was
-- never read or written by any route -- promoteToTask() on the frontend
-- was a hardcoded stub. Adding the FK now (it never had one) so the
-- column can't silently point at a deleted/nonexistent project once
-- routes start writing it.
--
-- project_tasks.from_ticket already stores the ticket's number
-- (VARCHAR, not an FK) as a one-way breadcrumb -- kept as-is; the real
-- reverse lookup is tickets.linked_project_id -> projects.id, which is
-- what actually lets "which project is this ticket linked to" resolve
-- without a text search.
-- utf8mb4 everywhere (hard rule).

SET NAMES utf8mb4;

ALTER TABLE tickets ADD CONSTRAINT fk_t_linked_project FOREIGN KEY (linked_project_id) REFERENCES projects(id);
