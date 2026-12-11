-- Revoke existing JWT sessions and make role/account changes effective immediately.
-- Additive and safe for existing users: all existing accounts start at version 0.
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS session_version INTEGER NOT NULL DEFAULT 0
  CHECK (session_version >= 0);
