-- Phase 4: Rename species enum values to Spanish domain language.
-- ALTER TYPE ... RENAME VALUE requires PostgreSQL 10+ (Cloud SQL PG14+ is fine).
ALTER TYPE "species" RENAME VALUE 'DOG' TO 'perro';
--> statement-breakpoint
ALTER TYPE "species" RENAME VALUE 'CAT' TO 'gato';
