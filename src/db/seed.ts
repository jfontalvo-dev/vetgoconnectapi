import { hash } from "bcrypt";
import { db } from "./client.ts";
import { users } from "./schema.ts";
import { eq } from "drizzle-orm";

/**
 * Seed database with sample veterinarian and tutor users.
 * Run with: deno run --allow-all src/db/seed.ts
 */

const VETERINARIAN = {
  email: "veterinarian@vetgoconnect.com",
  fullName: "Dr. María González",
  password: "SecurePassword123",
  licenseNumber: "VET-2024-001",
};

const TUTOR = {
  email: "tutor@vetgoconnect.com",
  fullName: "Juan Pérez",
  password: "SecurePassword123",
};

async function seed() {
  try {
    console.log("🌱 Starting seed...");

    // Check if users already exist
    const vetExists = await db.query.users.findFirst({
      where: eq(users.email, VETERINARIAN.email),
    });

    const tutorExists = await db.query.users.findFirst({
      where: eq(users.email, TUTOR.email),
    });

    // Seed veterinarian
    if (!vetExists) {
      const vetPasswordHash = await hash(VETERINARIAN.password);
      await db.insert(users).values({
        email: VETERINARIAN.email,
        passwordHash: vetPasswordHash,
        fullName: VETERINARIAN.fullName,
        role: "VETERINARIAN",
        licenseNumber: VETERINARIAN.licenseNumber,
      });
      console.log(`✅ Veterinarian created: ${VETERINARIAN.email}`);
    } else {
      console.log(`⏭️  Veterinarian already exists: ${VETERINARIAN.email}`);
    }

    // Seed tutor
    if (!tutorExists) {
      const tutorPasswordHash = await hash(TUTOR.password);
      await db.insert(users).values({
        email: TUTOR.email,
        passwordHash: tutorPasswordHash,
        fullName: TUTOR.fullName,
        role: "TUTOR",
        licenseNumber: null,
      });
      console.log(`✅ Tutor created: ${TUTOR.email}`);
    } else {
      console.log(`⏭️  Tutor already exists: ${TUTOR.email}`);
    }

    console.log("🎉 Seed completed!");
    Deno.exit(0);
  } catch (error) {
    console.error("❌ Seed failed:", error);
    Deno.exit(1);
  }
}

seed();
