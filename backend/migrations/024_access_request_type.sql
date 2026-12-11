-- 024: Add Access Request as a third ticket request type.
--
-- request_type was hardcoded to exactly incident/service_request since
-- the original schema. Problem/Change stay reserved (not implemented
-- yet, per the roadmap) -- this migration only adds Access Request.
-- utf8mb4 everywhere (hard rule).

SET NAMES utf8mb4;

ALTER TABLE tickets MODIFY COLUMN request_type ENUM('incident','service_request','access_request') NOT NULL;
