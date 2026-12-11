-- 026: Assets, Configuration Items, Knowledge Base.
--
-- All three are additive and low-risk to existing workflows -- fully
-- greenfield, no prior tables existed for any of them. A ticket can
-- optionally reference one asset and/or one CI (nullable FKs); neither
-- is required by any existing ticket-creation flow.
--
-- Knowledge Base suggestion during ticket creation is a simple
-- subcategory-code match (kb_articles.service_subcategory_code = the
-- selected subcategory) -- no full-text search infrastructure, matching
-- the roadmap's explicit "no complicated search infrastructure required"
-- scope for a demo.
-- utf8mb4 everywhere (hard rule).

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS assets (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  asset_tag    VARCHAR(40) NOT NULL UNIQUE,
  type         ENUM('laptop','desktop','printer','monitor','mobile','server','network_device','other') NOT NULL,
  manufacturer VARCHAR(120) NULL,
  model        VARCHAR(120) NULL,
  serial       VARCHAR(120) NULL,
  user_id      INT NULL,
  dept_code    VARCHAR(8) NULL,
  location     VARCHAR(190) NULL,
  status       ENUM('in_use','in_stock','under_repair','retired') NOT NULL DEFAULT 'in_use',
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_asset_user FOREIGN KEY (user_id) REFERENCES users(id),
  CONSTRAINT fk_asset_dept FOREIGN KEY (dept_code) REFERENCES departments(code),
  INDEX idx_asset_user (user_id),
  INDEX idx_asset_dept (dept_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS configuration_items (
  id         INT AUTO_INCREMENT PRIMARY KEY,
  name       VARCHAR(190) NOT NULL,
  type       ENUM('application','system','server','database','network_device','integration','azure_service','other') NOT NULL,
  status     ENUM('active','maintenance','retired') NOT NULL DEFAULT 'active',
  owner_dept_code VARCHAR(8) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ci_dept FOREIGN KEY (owner_dept_code) REFERENCES departments(code),
  INDEX idx_ci_dept (owner_dept_code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE tickets ADD COLUMN asset_id INT NULL AFTER custom_fields;
ALTER TABLE tickets ADD COLUMN ci_id INT NULL AFTER asset_id;
ALTER TABLE tickets ADD CONSTRAINT fk_t_asset FOREIGN KEY (asset_id) REFERENCES assets(id);
ALTER TABLE tickets ADD CONSTRAINT fk_t_ci FOREIGN KEY (ci_id) REFERENCES configuration_items(id);

CREATE TABLE IF NOT EXISTS kb_articles (
  id                     INT AUTO_INCREMENT PRIMARY KEY,
  title_en               VARCHAR(300) NOT NULL,
  title_ar               VARCHAR(300) NOT NULL,
  service_subcategory_code VARCHAR(20) NULL,
  symptoms               TEXT NULL,
  resolution             TEXT NOT NULL,
  workaround             TEXT NULL,
  owner_id               INT NOT NULL,
  review_date            DATE NULL,
  status                 ENUM('draft','published','archived') NOT NULL DEFAULT 'draft',
  created_at             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_kb_subcategory FOREIGN KEY (service_subcategory_code) REFERENCES service_subcategories(code),
  CONSTRAINT fk_kb_owner FOREIGN KEY (owner_id) REFERENCES users(id),
  INDEX idx_kb_subcategory (service_subcategory_code, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
