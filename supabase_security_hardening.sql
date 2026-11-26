-- Security Hardening Script for Attendance Management System
-- Run this in your Supabase SQL Editor to enable:
-- 1. Bcrypt password hashing (pgcrypto)
-- 2. Automatic password hashing on INSERT/UPDATE
-- 3. Brute-force rate limiting (5 failed attempts -> 5 min lockout)
-- 4. Server-side verify_user_login RPC (never returns password)
-- 5. Column-level protection on users.password & append-only audit history

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Hash any existing plaintext passwords in users
UPDATE users
SET password = crypt(password, gen_salt('bf'))
WHERE password IS NOT NULL
  AND password NOT LIKE '$2a$%'
  AND password NOT LIKE '$2b$%'
  AND password NOT LIKE '$2y$%';

-- 2. Trigger function to automatically bcrypt-hash passwords on INSERT or UPDATE
CREATE OR REPLACE FUNCTION hash_user_password()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF NEW.password IS NOT NULL AND NEW.password <> '' THEN
    IF NEW.password NOT LIKE '$2a$%' AND NEW.password NOT LIKE '$2b$%' AND NEW.password NOT LIKE '$2y$%' THEN
      NEW.password := crypt(NEW.password, gen_salt('bf'));
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_hash_user_password ON users;
CREATE TRIGGER trg_hash_user_password
BEFORE INSERT OR UPDATE OF password ON users
FOR EACH ROW
EXECUTE FUNCTION hash_user_password();

-- 3. Brute-force login attempt tracking table (internal only)
CREATE TABLE IF NOT EXISTS login_attempts (
  attempt_key TEXT PRIMARY KEY,
  failed_count INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ
);

ALTER TABLE login_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE login_attempts FROM anon, authenticated;

-- 4. Server-side login verification RPC with brute-force lockout
CREATE OR REPLACE FUNCTION verify_user_login(
  p_username TEXT,
  p_password TEXT,
  p_role TEXT
)
RETURNS TABLE (
  id UUID,
  name TEXT,
  username TEXT,
  email TEXT,
  role TEXT,
  department TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_key TEXT := lower(trim(p_role)) || ':' || lower(trim(p_username));
  v_locked_until TIMESTAMPTZ;
BEGIN
  v_locked_until := (
    SELECT la.locked_until
    FROM login_attempts la
    WHERE la.attempt_key = v_key
    LIMIT 1
  );

  IF v_locked_until IS NOT NULL AND v_locked_until > NOW() THEN
    RAISE EXCEPTION 'Too many failed login attempts. Please try again in 5 minutes.';
  END IF;

  RETURN QUERY
  SELECT u.id, u.name, u.username, u.email, u.role, u.department
  FROM users u
  WHERE u.username = trim(p_username)
    AND u.role = p_role
    AND u.password = crypt(trim(p_password), u.password)
  LIMIT 1;

  IF FOUND THEN
    DELETE FROM login_attempts WHERE attempt_key = v_key;
    RETURN;
  END IF;

  -- Record failed attempt
  INSERT INTO login_attempts (attempt_key, failed_count, locked_until)
  VALUES (v_key, 1, NULL)
  ON CONFLICT (attempt_key) DO UPDATE
  SET failed_count = CASE
        WHEN login_attempts.locked_until IS NOT NULL AND login_attempts.locked_until <= NOW() THEN 1
        ELSE login_attempts.failed_count + 1
      END,
      locked_until = CASE
        WHEN (CASE WHEN login_attempts.locked_until IS NOT NULL AND login_attempts.locked_until <= NOW() THEN 1 ELSE login_attempts.failed_count + 1 END) >= 5
          THEN NOW() + INTERVAL '5 minutes'
        ELSE NULL
      END;

  RETURN;
END;
$$;

GRANT EXECUTE ON FUNCTION verify_user_login(TEXT, TEXT, TEXT) TO anon, authenticated;

-- 5. Revoke direct SELECT on users.password & protect superadmin deletion
REVOKE SELECT ON TABLE users FROM anon, authenticated;
GRANT SELECT (id, name, username, email, role, department, created_at) ON TABLE users TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE users TO anon, authenticated;

DROP POLICY IF EXISTS "Allow anonymous delete access on users" ON users;
DROP POLICY IF EXISTS "Prevent deleting superadmin via API" ON users;
CREATE POLICY "Prevent deleting superadmin via API" ON users
FOR DELETE USING (role <> 'superadmin');

-- 6. Make attendance_modification_history append-only (no UPDATE/DELETE via API)
DROP POLICY IF EXISTS "Allow anonymous update access on attendance_modification_history" ON attendance_modification_history;
DROP POLICY IF EXISTS "Allow anonymous delete access on attendance_modification_history" ON attendance_modification_history;
