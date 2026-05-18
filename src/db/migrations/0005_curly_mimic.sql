ALTER TYPE "species" ADD VALUE 'perro';--> statement-breakpoint
ALTER TYPE "species" ADD VALUE 'gato';--> statement-breakpoint
ALTER TABLE "consultations" ADD COLUMN "services_rendered" jsonb;--> statement-breakpoint
ALTER TABLE "consultations" ADD COLUMN "next_recommended_services" jsonb;--> statement-breakpoint
ALTER TABLE "consultations" ADD COLUMN "proof_photos_urls" jsonb;--> statement-breakpoint
ALTER TABLE "pets" ADD COLUMN "profile_photo_url" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "face_id_url" text;