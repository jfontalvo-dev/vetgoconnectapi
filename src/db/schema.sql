-- The Novapet — full schema (idempotent)
-- Run with: deno task db:migrate

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ─── Enums ──────────────────────────────────────────────────────────────────
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('VETERINARIAN', 'TUTOR');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE species AS ENUM ('perro', 'gato');
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- Phase 4: rename English values to Spanish if DB was created before migration 0003
DO $$ BEGIN
  ALTER TYPE species RENAME VALUE 'DOG' TO 'perro';
EXCEPTION WHEN invalid_parameter_value THEN null; END $$;
DO $$ BEGIN
  ALTER TYPE species RENAME VALUE 'CAT' TO 'gato';
EXCEPTION WHEN invalid_parameter_value THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE notification_status AS ENUM ('PENDING', 'SENT', 'READ');
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE service_type AS ENUM (
    'Baño', 'Corte de uñas', 'Limpieza de oídos', 'Vacunación',
    'Aplicación de medicamentos', 'Limpieza de heridas', 'Guardería'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE booking_status AS ENUM ('PENDING', 'CONFIRMED', 'COMPLETED');
EXCEPTION WHEN duplicate_object THEN null; END $$;

-- ─── Users ──────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email                 VARCHAR(255) UNIQUE NOT NULL,
  password_hash         VARCHAR(255) NOT NULL,
  full_name             VARCHAR(150) NOT NULL,
  role                  user_role NOT NULL,
  license_number        VARCHAR(50),
  created_at            TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at            TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- Phase 3: extended profile columns
ALTER TABLE users ADD COLUMN IF NOT EXISTS first_name           VARCHAR(100);
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_name            VARCHAR(100);
ALTER TABLE users ADD COLUMN IF NOT EXISTS identification_number VARCHAR(50);
ALTER TABLE users ADD COLUMN IF NOT EXISTS birthdate            DATE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS address              TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone                VARCHAR(20);

-- Phase 5: biometric face photo
ALTER TABLE users ADD COLUMN IF NOT EXISTS face_id_url          TEXT;

DO $$ BEGIN
  ALTER TABLE users ADD CONSTRAINT users_identification_number_unique UNIQUE (identification_number);
EXCEPTION WHEN duplicate_object OR duplicate_table THEN null; END $$;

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

-- Phase 5: pet profile photo
ALTER TABLE pets ADD COLUMN IF NOT EXISTS profile_photo_url TEXT;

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

-- Phase 5: structured services and proof photos
ALTER TABLE consultations ADD COLUMN IF NOT EXISTS services_rendered          JSONB;
ALTER TABLE consultations ADD COLUMN IF NOT EXISTS next_recommended_services  JSONB;
ALTER TABLE consultations ADD COLUMN IF NOT EXISTS proof_photos_urls          JSONB;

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

-- ─── Service Bookings ────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS service_bookings (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tutor_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  pet_id          UUID NOT NULL REFERENCES pets(id) ON DELETE CASCADE,
  service_type    service_type NOT NULL,
  scheduled_date  TIMESTAMPTZ NOT NULL,
  status          booking_status DEFAULT 'PENDING' NOT NULL,
  notes           TEXT,
  created_at      TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at      TIMESTAMPTZ DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_bookings_tutor  ON service_bookings(tutor_id);
CREATE INDEX IF NOT EXISTS idx_bookings_status ON service_bookings(status);

-- ─── Password Resets ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS password_resets (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email_or_phone  VARCHAR(255) NOT NULL,
  code            VARCHAR(6) NOT NULL,
  expires_at      TIMESTAMPTZ NOT NULL,
  created_at      TIMESTAMPTZ DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_password_resets_email_or_phone
  ON password_resets(email_or_phone);
