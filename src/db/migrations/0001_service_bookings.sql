-- Migration: add service_bookings table
-- Run after: 0000_shiny_paibok.sql

DO $$ BEGIN
  CREATE TYPE "service_type" AS ENUM (
    'Baño',
    'Corte de uñas',
    'Limpieza de oídos',
    'Vacunación',
    'Aplicación de medicamentos',
    'Limpieza de heridas',
    'Guardería'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "booking_status" AS ENUM ('PENDING', 'CONFIRMED', 'COMPLETED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "service_bookings" (
  "id"             UUID             NOT NULL DEFAULT gen_random_uuid(),
  "tutor_id"       UUID             NOT NULL,
  "pet_id"         UUID             NOT NULL,
  "service_type"   "service_type"   NOT NULL,
  "scheduled_date" TIMESTAMPTZ      NOT NULL,
  "status"         "booking_status" NOT NULL DEFAULT 'PENDING',
  "notes"          TEXT,
  "created_at"     TIMESTAMPTZ      NOT NULL DEFAULT now(),
  "updated_at"     TIMESTAMPTZ      NOT NULL DEFAULT now(),
  CONSTRAINT "service_bookings_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "service_bookings"
  ADD CONSTRAINT "service_bookings_tutor_id_users_id_fk"
  FOREIGN KEY ("tutor_id") REFERENCES "users"("id") ON DELETE CASCADE;

ALTER TABLE "service_bookings"
  ADD CONSTRAINT "service_bookings_pet_id_pets_id_fk"
  FOREIGN KEY ("pet_id") REFERENCES "pets"("id") ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS "idx_bookings_tutor"  ON "service_bookings" ("tutor_id");
CREATE INDEX IF NOT EXISTS "idx_bookings_status" ON "service_bookings" ("status");
