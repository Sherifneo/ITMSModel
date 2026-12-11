-- 023: Project Phases / WBS grouping.
--
-- A phase is an additional organizational dimension on top of the
-- existing kanban board -- a task keeps its Kanban status (backlog/todo/
-- in_progress/review/done) AND can optionally belong to a phase; phases
-- are not a replacement for the kanban columns.
--
-- WBS numbers (1.1, 1.2, 2.1, ...) are intentionally NOT stored anywhere
-- -- they're computed from phase.sequence + task order at read/render
-- time, so renumbering never requires a bulk update and can't drift out
-- of sync with the actual ordering.
-- utf8mb4 everywhere (hard rule).

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS project_phases (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  project_id    INT NOT NULL,
  name_en       VARCHAR(200) NOT NULL,
  name_ar       VARCHAR(200) NOT NULL,
  sequence      INT NOT NULL,
  planned_start DATE NULL,
  planned_end   DATE NULL,
  status        ENUM('not_started','in_progress','completed') NOT NULL DEFAULT 'not_started',
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_pp_project FOREIGN KEY (project_id) REFERENCES projects(id),
  UNIQUE KEY uq_pp_project_sequence (project_id, sequence),
  INDEX idx_pp_project (project_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE project_tasks ADD COLUMN phase_id INT NULL AFTER col;
ALTER TABLE project_tasks ADD CONSTRAINT fk_pt_phase FOREIGN KEY (phase_id) REFERENCES project_phases(id);
