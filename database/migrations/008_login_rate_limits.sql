-- Database-backed login throttling per account identifier and client IP.
CREATE TABLE IF NOT EXISTS auth_login_attempts (
  identity TEXT NOT NULL,
  ip_address TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  window_started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  locked_until TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (identity, ip_address)
);
CREATE INDEX IF NOT EXISTS auth_login_attempts_lock_idx
  ON auth_login_attempts(locked_until) WHERE locked_until IS NOT NULL;
