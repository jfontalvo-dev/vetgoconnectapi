-- VetGoConnect — initial schema
-- Run with: psql -d vetgoconnect -f src/db/schema.sql

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─── Enums ──────────────────────────────────────────────────────────────────
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('VETERINARIAN', 'TUTOR');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE species AS ENUM ('DOG', 'CAT');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE notification_status AS ENUM ('PENDING', 'SENT', 'READ');
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- ─── Users ──────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email           VARCHAR(255) UNIQUE NOT NULL,
  password_hash   VARCHAR(255) NOT NULL,
  full_name       VARCHAR(150) NOT NULL,
  role            user_role NOT NULL,
  license_number  VARCHAR(50),
  created_at      TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at      TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- ─── Pets ───────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS pets (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tutor_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name        VARCHAR(100) NOT NULL,
  species     species NOT NULL,
  breed       VARCHAR(100),
  birth_date  DATE,
  created_at  TIMESTAMPTZ DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pets_tutor ON pets(tutor_id);

-- ─── Vaccines (Digital Card) ────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS vaccines (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pet_id            UUID NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  veterinarian_id   UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  vaccine_name      VARCHAR(150) NOT NULL,
  application_date  DATE NOT NULL,
  next_dose_date    DATE,
  notes             TEXT,
  created_at        TIMESTAMPTZ DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_vaccines_pet ON vaccines(pet_id);
CREATE INDEX IF NOT EXISTS idx_vaccines_next_dose
  ON vaccines(next_dose_date) WHERE next_dose_date IS NOT NULL;

-- ─── Consultations (Medical History) ────────────────────────────────────────
CREATE TABLE IF NOT EXISTS consultations (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pet_id              UUID NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  veterinarian_id     UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  consultation_date   TIMESTAMPTZ NOT NULL,
  diagnosis           TEXT NOT NULL,
  procedures          TEXT,
  notes               TEXT,
  created_at          TIMESTAMPTZ DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_consultations_pet_date
  ON consultations(pet_id, consultation_date DESC);

-- ─── Notifications ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS notifications (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pet_id      UUID REFERENCES pets(id) ON DELETE CASCADE,
  vaccine_id  UUID REFERENCES vaccines(id) ON DELETE CASCADE,
  title       VARCHAR(200) NOT NULL,
  message     TEXT NOT NULL,
  status      notification_status DEFAULT 'PENDING' NOT NULL,
  dispatched  BOOLEAN DEFAULT FALSE NOT NULL,
  created_at  TIMESTAMPTZ DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notifications_user_status
  ON notifications(user_id, status);
