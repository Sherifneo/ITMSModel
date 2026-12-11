-- 037_user_profiles.sql
-- Add profile customization fields to users table

SET NAMES utf8mb4;

ALTER TABLE users 
    ADD COLUMN avatar_url VARCHAR(255) NULL AFTER name_ar,
    ADD COLUMN bio TEXT NULL AFTER avatar_url;
