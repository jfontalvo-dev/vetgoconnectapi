-- Phase 5: image URL columns and expanded consultation fields

-- Users: biometric face photo captured at registration
ALTER TABLE users ADD COLUMN IF NOT EXISTS face_id_url TEXT;

-- Pets: profile photo
ALTER TABLE pets ADD COLUMN IF NOT EXISTS profile_photo_url TEXT;

-- Consultations: structured services list, follow-up recommendations, and proof photos
ALTER TABLE consultations ADD COLUMN IF NOT EXISTS services_rendered          JSONB;
ALTER TABLE consultations ADD COLUMN IF NOT EXISTS next_recommended_services  JSONB;
ALTER TABLE consultations ADD COLUMN IF NOT EXISTS proof_photos_urls          JSONB;
