-- 001: Phase 1 foundation schema. Idempotent. utf8mb4 everywhere (hard rule).
-- Design leaves room for Phase 2+ (problems, changes, CIs, knowledge) without
-- reshaping these tables.

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS departments (
  code        VARCHAR(8) PRIMARY KEY,
  name_en     VARCHAR(120) NOT NULL,
  name_ar     VARCHAR(120) NOT NULL,
  active      TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sections (
  code        VARCHAR(8) PRIMARY KEY,
  dept_code   VARCHAR(8) NOT NULL,
  name_en     VARCHAR(120) NOT NULL,
  name_ar     VARCHAR(120) NOT NULL,
  active      TINYINT(1) NOT NULL DEFAULT 1,
  CONSTRAINT fk_sections_dept FOREIGN KEY (dept_code) REFERENCES departments(code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS users (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  email         VARCHAR(190) NOT NULL UNIQUE,
  name_en       VARCHAR(120) NOT NULL,
  name_ar       VARCHAR(120) NOT NULL,
  title_en      VARCHAR(120) NULL,
  title_ar      VARCHAR(120) NULL,
  role          ENUM('admin','ict_manager','section_manager','dept_head','agent','staff','auditor') NOT NULL DEFAULT 'staff',
  dept_code     VARCHAR(8) NOT NULL,
  section_code  VARCHAR(8) NULL,
  password_hash VARCHAR(255) NULL,           -- scrypt: N$r$p$salt$hash (hex)
  external_identity VARCHAR(190) NULL,       -- reserved for Entra ID sync
  active        TINYINT(1) NOT NULL DEFAULT 1,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_users_dept FOREIGN KEY (dept_code) REFERENCES departments(code),
  CONSTRAINT fk_users_section FOREIGN KEY (section_code) REFERENCES sections(code),
  INDEX idx_users_section (section_code, role, active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sessions (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  user_id     INT NOT NULL,
  token_hash  CHAR(64) NOT NULL UNIQUE,      -- sha256(token + pepper)
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at  DATETIME NOT NULL,
  revoked_at  DATETIME NULL,
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id),
  INDEX idx_sessions_expiry (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Service catalogue: category (routes to a section) → subcategory (flags).
CREATE TABLE IF NOT EXISTS service_categories (
  code         VARCHAR(12) PRIMARY KEY,
  section_code VARCHAR(8) NOT NULL,
  name_en      VARCHAR(120) NOT NULL,
  name_ar      VARCHAR(120) NOT NULL,
  icon         VARCHAR(8) NULL,
  active       TINYINT(1) NOT NULL DEFAULT 1,
  CONSTRAINT fk_cat_section FOREIGN KEY (section_code) REFERENCES sections(code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS service_subcategories (
  code           VARCHAR(20) PRIMARY KEY,
  category_code  VARCHAR(12) NOT NULL,
  name_en        VARCHAR(120) NOT NULL,
  name_ar        VARCHAR(120) NOT NULL,
  requires_approval TINYINT(1) NOT NULL DEFAULT 0,
  active         TINYINT(1) NOT NULL DEFAULT 1,
  CONSTRAINT fk_sub_cat FOREIGN KEY (category_code) REFERENCES service_categories(code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sla_definitions (
  priority        ENUM('P1','P2','P3','P4') PRIMARY KEY,
  response_hours  DECIMAL(6,2) NOT NULL,
  resolution_hours DECIMAL(6,2) NOT NULL,
  clock           ENUM('24x7','business') NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tickets (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  number        VARCHAR(20) NOT NULL UNIQUE,          -- T-2026-0001
  request_type  ENUM('incident','service_request') NOT NULL,
  category_code VARCHAR(12) NOT NULL,
  subcategory_code VARCHAR(20) NOT NULL,
  section_code  VARCHAR(8) NOT NULL,
  title         VARCHAR(300) NOT NULL,
  description   TEXT NOT NULL,
  requester_id  INT NOT NULL,
  dept_code     VARCHAR(8) NOT NULL,
  priority      ENUM('P1','P2','P3','P4') NOT NULL,
  status        ENUM('new','triage','pending_approval','in_progress','waiting_user','on_hold','resolved','closed') NOT NULL DEFAULT 'new',
  assignee_id   INT NULL,
  response_due  DATETIME NOT NULL,
  resolution_due DATETIME NOT NULL,
  first_response_at DATETIME NULL,
  resolved_at   DATETIME NULL,
  closed_at     DATETIME NULL,
  reopen_count  INT NOT NULL DEFAULT 0,
  linked_project_id INT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_t_cat FOREIGN KEY (category_code) REFERENCES service_categories(code),
  CONSTRAINT fk_t_sub FOREIGN KEY (subcategory_code) REFERENCES service_subcategories(code),
  CONSTRAINT fk_t_section FOREIGN KEY (section_code) REFERENCES sections(code),
  CONSTRAINT fk_t_requester FOREIGN KEY (requester_id) REFERENCES users(id),
  CONSTRAINT fk_t_assignee FOREIGN KEY (assignee_id) REFERENCES users(id),
  INDEX idx_t_queue (section_code, status),
  INDEX idx_t_requester (requester_id, status),
  INDEX idx_t_sla (status, resolution_due)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ticket_comments (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  ticket_id  INT NOT NULL,
  author_id  INT NOT NULL,
  body       TEXT NOT NULL,
  internal   TINYINT(1) NOT NULL DEFAULT 0,   -- internal notes hidden from requester
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_tc_ticket FOREIGN KEY (ticket_id) REFERENCES tickets(id),
  CONSTRAINT fk_tc_author FOREIGN KEY (author_id) REFERENCES users(id),
  INDEX idx_tc_ticket (ticket_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ticket_attachments (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  ticket_id  INT NOT NULL,
  uploader_id INT NOT NULL,
  file_name  VARCHAR(255) NOT NULL,
  mime_type  VARCHAR(120) NOT NULL,
  size_bytes INT NOT NULL,
  storage_path VARCHAR(300) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ta_ticket FOREIGN KEY (ticket_id) REFERENCES tickets(id),
  CONSTRAINT fk_ta_user FOREIGN KEY (uploader_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ticket_history (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  ticket_id  INT NOT NULL,
  actor_id   INT NULL,
  event      VARCHAR(60) NOT NULL,             -- created|status|assigned|priority|…
  detail     VARCHAR(400) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_th_ticket FOREIGN KEY (ticket_id) REFERENCES tickets(id),
  INDEX idx_th_ticket (ticket_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Polymorphic approvals: ticket approval, reassignment, task review (Phase 1).
CREATE TABLE IF NOT EXISTS approvals (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  kind        ENUM('ticket','reassignment','task_review') NOT NULL,
  entity_id   INT NOT NULL,                    -- ticket id or task id
  requested_by INT NOT NULL,
  approver_id INT NOT NULL,
  state       ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
  reason      VARCHAR(400) NULL,
  decided_at  DATETIME NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ap_requester FOREIGN KEY (requested_by) REFERENCES users(id),
  CONSTRAINT fk_ap_approver FOREIGN KEY (approver_id) REFERENCES users(id),
  INDEX idx_ap_inbox (approver_id, state),
  INDEX idx_ap_entity (kind, entity_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS projects (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  code        VARCHAR(24) NOT NULL UNIQUE,     -- SBAHC-2026-000001
  legacy_no   INT NULL,
  name_en     VARCHAR(300) NOT NULL,
  name_ar     VARCHAR(300) NOT NULL,
  dept_code   VARCHAR(8) NOT NULL,
  program     VARCHAR(24) NOT NULL DEFAULT 'erp',
  owner_id    INT NOT NULL,
  stakeholder VARCHAR(190) NULL,
  team_note   VARCHAR(300) NULL,
  status      ENUM('not_started','in_progress','on_hold','suspended','completed','closed') NOT NULL DEFAULT 'not_started',
  stage       VARCHAR(20) NULL,                -- UAT / Live / …
  completion  TINYINT NOT NULL DEFAULT 0,
  priority    ENUM('critical','high','medium','low') NOT NULL DEFAULT 'medium',
  is_delayed  TINYINT(1) NOT NULL DEFAULT 0,
  delay_reason_en VARCHAR(400) NULL,
  delay_reason_ar VARCHAR(400) NULL,
  planned_start DATE NULL,
  planned_end   DATE NULL,
  go_live_date  DATE NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_p_dept FOREIGN KEY (dept_code) REFERENCES departments(code),
  CONSTRAINT fk_p_owner FOREIGN KEY (owner_id) REFERENCES users(id),
  INDEX idx_p_portfolio (status, dept_code, priority)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS project_tasks (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  project_id  INT NOT NULL,
  title_en    VARCHAR(300) NOT NULL,
  title_ar    VARCHAR(300) NOT NULL,
  col         ENUM('backlog','todo','in_progress','review','done') NOT NULL DEFAULT 'backlog',
  assignee_id INT NULL,
  est_days    INT NULL,
  due_date    DATE NULL,
  from_ticket VARCHAR(20) NULL,
  approved_by INT NULL,
  approved_at DATETIME NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_pt_project FOREIGN KEY (project_id) REFERENCES projects(id),
  CONSTRAINT fk_pt_assignee FOREIGN KEY (assignee_id) REFERENCES users(id),
  INDEX idx_pt_board (project_id, col)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS task_comments (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  task_id    INT NOT NULL,
  author_id  INT NOT NULL,
  body       TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_tkc_task FOREIGN KEY (task_id) REFERENCES project_tasks(id),
  CONSTRAINT fk_tkc_author FOREIGN KEY (author_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS project_milestones (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  project_id INT NOT NULL,
  name_en    VARCHAR(200) NOT NULL,
  name_ar    VARCHAR(200) NOT NULL,
  planned_date DATE NOT NULL,
  status     ENUM('done','risk','pending') NOT NULL DEFAULT 'pending',
  CONSTRAINT fk_pm_project FOREIGN KEY (project_id) REFERENCES projects(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS project_escalations (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  project_id INT NOT NULL,
  raised_by  INT NOT NULL,
  email_to   VARCHAR(190) NULL,
  email_cc   VARCHAR(400) NULL,
  reason     TEXT NOT NULL,
  state      ENUM('open','closed') NOT NULL DEFAULT 'open',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_pe_project FOREIGN KEY (project_id) REFERENCES projects(id),
  CONSTRAINT fk_pe_user FOREIGN KEY (raised_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notifications (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT NOT NULL,
  body_en    VARCHAR(400) NOT NULL,
  body_ar    VARCHAR(400) NOT NULL,
  read_at    DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_n_user FOREIGN KEY (user_id) REFERENCES users(id),
  INDEX idx_n_inbox (user_id, read_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_logs (
  id         BIGINT AUTO_INCREMENT PRIMARY KEY,
  actor_id   INT NULL,
  entity     VARCHAR(40) NOT NULL,
  entity_id  VARCHAR(40) NOT NULL,
  action     VARCHAR(60) NOT NULL,
  old_value  TEXT NULL,
  new_value  TEXT NULL,
  ip         VARCHAR(64) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_audit_entity (entity, entity_id),
  INDEX idx_audit_time (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS schema_migrations (
  filename   VARCHAR(120) PRIMARY KEY,
  applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO sla_definitions (priority, response_hours, resolution_hours, clock) VALUES
  ('P1', 1, 4, '24x7'), ('P2', 2, 8, '24x7'), ('P3', 8, 24, 'business'), ('P4', 24, 72, 'business');
