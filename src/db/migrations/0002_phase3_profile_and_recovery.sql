-- Phase 3: Expanded user profiles & OTP-based password recovery
-- Generated manually; mirrors what `deno task db:generate` would produce after
-- updating src/db/schema.ts.  Run via: deno task db:migrate

-- ─── 1. Expanded user profile columns ────────────────────────────────────────
ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "first_name"             VARCHAR(100),
  ADD COLUMN IF NOT EXISTS "last_name"              VARCHAR(100),
  ADD COLUMN IF NOT EXISTS "identification_number"  VARCHAR(50),
  ADD COLUMN IF NOT EXISTS "birthdate"              DATE,
  ADD COLUMN IF NOT EXISTS "address"                TEXT,
  ADD COLUMN IF NOT EXISTS "phone"                  VARCHAR(20);

-- Partial unique index so NULLs are excluded (PostgreSQL allows multiple NULLs)
CREATE UNIQUE INDEX IF NOT EXISTS "idx_users_identification_number"
  ON "users" ("identification_number")
  WHERE "identification_number" IS NOT NULL;

-- ─── 2. OTP / password-reset tokens table ────────────────────────────────────
CREATE TABLE IF NOT EXISTS "password_resets" (
  "id"             UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  "email_or_phone" VARCHAR(255) NOT NULL,
  "code"           VARCHAR(6)   NOT NULL,
  "expires_at"     TIMESTAMPTZ  NOT NULL,
  "created_at"     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS "idx_password_resets_email_or_phone"
  ON "password_resets" ("email_or_phone");
