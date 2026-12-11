-- 009: Project document uploads, mirroring ticket_attachments exactly —
-- same columns, same FK shape, same on-disk storage convention (outside
-- the Passenger per-deploy folder via config.uploadDir).
-- utf8mb4 everywhere (hard rule).

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS project_documents (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  project_id   INT NOT NULL,
  uploader_id  INT NOT NULL,
  file_name    VARCHAR(255) NOT NULL,
  mime_type    VARCHAR(120) NOT NULL,
  size_bytes   INT NOT NULL,
  storage_path VARCHAR(300) NOT NULL,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_pd_project FOREIGN KEY (project_id) REFERENCES projects(id),
  CONSTRAINT fk_pd_user FOREIGN KEY (uploader_id) REFERENCES users(id),
  INDEX idx_pd_project (project_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
