-- 031: Task Management System Module
-- Adds detailed task execution structure alongside existing Kanban project_tasks.

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS task_workstreams (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  name_en     VARCHAR(120) NOT NULL,
  name_ar     VARCHAR(120) NOT NULL,
  active      TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS task_types (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  name_en     VARCHAR(120) NOT NULL,
  name_ar     VARCHAR(120) NOT NULL,
  active      TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS task_waiting_reasons (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  reason_en   VARCHAR(120) NOT NULL,
  reason_ar   VARCHAR(120) NOT NULL,
  active      TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tasks (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  task_number      VARCHAR(40) NOT NULL UNIQUE,     -- e.g. TASK-000001 or ERP-2026-001
  project_id       INT NOT NULL,                    -- Every task belongs to a project
  kanban_task_id   INT NULL,                        -- Optional link to existing project_tasks
  parent_task_id   INT NULL,
  root_task_id     INT NULL,
  hierarchy_level  INT NOT NULL DEFAULT 0,
  sort_order       INT NOT NULL DEFAULT 0,

  title            VARCHAR(300) NOT NULL,
  description      TEXT NULL,

  workstream_id    INT NULL,
  task_type_id     INT NULL,

  priority         ENUM('low','medium','high','critical') NOT NULL DEFAULT 'medium',
  status           ENUM('started','in_progress','waiting','completed') NOT NULL DEFAULT 'started',
  progress         INT NOT NULL DEFAULT 0,          -- 0 to 100

  creator_id       INT NOT NULL,
  manager_id       INT NOT NULL,

  estimated_hours  DECIMAL(8,2) NULL,
  actual_hours     DECIMAL(8,2) NULL,

  start_date       DATE NULL,
  due_date         DATE NULL,
  completed_at     DATETIME NULL,
  completed_by     INT NULL,
  completion_comment TEXT NULL,

  waiting_reason_id    INT NULL,
  waiting_reason_text  VARCHAR(400) NULL,
  waiting_since        DATETIME NULL,
  expected_resume_date DATE NULL,

  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT fk_tms_t_project FOREIGN KEY (project_id) REFERENCES projects(id),
  CONSTRAINT fk_tms_t_kanban FOREIGN KEY (kanban_task_id) REFERENCES project_tasks(id),
  CONSTRAINT fk_tms_t_parent FOREIGN KEY (parent_task_id) REFERENCES tasks(id),
  CONSTRAINT fk_tms_t_root FOREIGN KEY (root_task_id) REFERENCES tasks(id),
  CONSTRAINT fk_tms_t_workstream FOREIGN KEY (workstream_id) REFERENCES task_workstreams(id),
  CONSTRAINT fk_tms_t_type FOREIGN KEY (task_type_id) REFERENCES task_types(id),
  CONSTRAINT fk_tms_t_creator FOREIGN KEY (creator_id) REFERENCES users(id),
  CONSTRAINT fk_tms_t_manager FOREIGN KEY (manager_id) REFERENCES users(id),
  CONSTRAINT fk_tms_t_completed_by FOREIGN KEY (completed_by) REFERENCES users(id),
  CONSTRAINT fk_tms_t_waiting FOREIGN KEY (waiting_reason_id) REFERENCES task_waiting_reasons(id),

  INDEX idx_tms_t_project (project_id, status),
  INDEX idx_tms_t_manager (manager_id, status),
  INDEX idx_tms_t_parent (parent_task_id),
  INDEX idx_tms_t_due_date (due_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS task_assignments (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  task_id         INT NOT NULL,
  user_id         INT NOT NULL,
  assignment_role ENUM('primary','support','reviewer','watcher') NOT NULL DEFAULT 'primary',
  assigned_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  assigned_by     INT NOT NULL,
  
  CONSTRAINT fk_tms_ta_task FOREIGN KEY (task_id) REFERENCES tasks(id),
  CONSTRAINT fk_tms_ta_user FOREIGN KEY (user_id) REFERENCES users(id),
  CONSTRAINT fk_tms_ta_assigned_by FOREIGN KEY (assigned_by) REFERENCES users(id),
  UNIQUE KEY uk_tms_ta_task_user (task_id, user_id, assignment_role),
  INDEX idx_tms_ta_user (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS task_dependencies (
  id                  INT AUTO_INCREMENT PRIMARY KEY,
  task_id             INT NOT NULL,
  depends_on_task_id  INT NOT NULL,
  dependency_type     ENUM('blocks') NOT NULL DEFAULT 'blocks',
  created_by          INT NOT NULL,
  created_at          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT fk_tms_td_task FOREIGN KEY (task_id) REFERENCES tasks(id),
  CONSTRAINT fk_tms_td_depends FOREIGN KEY (depends_on_task_id) REFERENCES tasks(id),
  CONSTRAINT fk_tms_td_creator FOREIGN KEY (created_by) REFERENCES users(id),
  UNIQUE KEY uk_tms_td_link (task_id, depends_on_task_id, dependency_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS task_status_history (
  id          INT AUTO_INCREMENT PRIMARY KEY,
  task_id     INT NOT NULL,
  old_status  VARCHAR(50) NULL,
  new_status  VARCHAR(50) NOT NULL,
  changed_by  INT NOT NULL,
  reason      TEXT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT fk_tms_tsh_task FOREIGN KEY (task_id) REFERENCES tasks(id),
  CONSTRAINT fk_tms_tsh_user FOREIGN KEY (changed_by) REFERENCES users(id),
  INDEX idx_tms_tsh_task (task_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tms_task_comments (
  id                INT AUTO_INCREMENT PRIMARY KEY,
  task_id           INT NOT NULL,
  author_id         INT NOT NULL,
  body              TEXT NOT NULL,
  parent_comment_id INT NULL,
  created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT fk_tms_tc_task FOREIGN KEY (task_id) REFERENCES tasks(id),
  CONSTRAINT fk_tms_tc_author FOREIGN KEY (author_id) REFERENCES users(id),
  CONSTRAINT fk_tms_tc_parent FOREIGN KEY (parent_comment_id) REFERENCES tms_task_comments(id),
  INDEX idx_tms_tc_task (task_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS tms_task_attachments (
  id            INT AUTO_INCREMENT PRIMARY KEY,
  task_id       INT NOT NULL,
  uploader_id   INT NOT NULL,
  file_name     VARCHAR(255) NOT NULL,
  storage_path  VARCHAR(300) NOT NULL,
  mime_type     VARCHAR(120) NOT NULL,
  file_size     INT NOT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT fk_tms_tatt_task FOREIGN KEY (task_id) REFERENCES tasks(id),
  CONSTRAINT fk_tms_tatt_user FOREIGN KEY (uploader_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS task_activity (
  id            BIGINT AUTO_INCREMENT PRIMARY KEY,
  task_id       INT NOT NULL,
  user_id       INT NOT NULL,
  activity_type VARCHAR(60) NOT NULL,
  old_value     TEXT NULL,
  new_value     TEXT NULL,
  description   VARCHAR(400) NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT fk_tms_tact_task FOREIGN KEY (task_id) REFERENCES tasks(id),
  CONSTRAINT fk_tms_tact_user FOREIGN KEY (user_id) REFERENCES users(id),
  INDEX idx_tms_tact_task (task_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Master Data Seeds
INSERT INTO task_workstreams (name_en, name_ar) VALUES
('Finance', 'المالية'),
('HR', 'الموارد البشرية'),
('Procurement', 'المشتريات'),
('IT', 'تقنية المعلومات'),
('Operations', 'العمليات'),
('Warehouse', 'المستودع'),
('Digital Transformation', 'التحول الرقمي');

INSERT INTO task_types (name_en, name_ar) VALUES
('Development', 'تطوير'),
('Configuration', 'إعداد'),
('Testing', 'اختبار'),
('Review', 'مراجعة'),
('Documentation', 'توثيق'),
('Support', 'دعم'),
('Meeting', 'اجتماع'),
('Approval', 'موافقة'),
('Deployment', 'نشر'),
('Investigation', 'تحقيق');

INSERT INTO task_waiting_reasons (reason_en, reason_ar) VALUES
('Awaiting Approval', 'بانتظار الموافقة'),
('Awaiting User', 'بانتظار المستخدم'),
('Awaiting Vendor', 'بانتظار المورد'),
('Awaiting Information', 'بانتظار معلومات'),
('Dependency', 'اعتمادية'),
('Technical Issue', 'مشكلة تقنية'),
('Management Decision', 'قرار إداري'),
('Other', 'أخرى');
