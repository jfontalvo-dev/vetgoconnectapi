import { hash } from "bcrypt";
import { db } from "./client.ts";
import { pets, users } from "./schema.ts";
import { eq } from "drizzle-orm";

const VETERINARIAN = {
  email: "veterinarian@thenovapet.com",
  fullName: "Dr. María González",
  firstName: "María",
  lastName: "González",
  identificationNumber: "V-12345678",
  birthdate: "1985-03-15",
  address: "Av. Principal, Consultorio 4, Caracas",
  phone: "+58 412-1234567",
  password: "vet123456",
  licenseNumber: "VET-2024-001",
};

const TUTORS = [
  {
    email: "carlos.mendoza@thenovapet.com",
    fullName: "Carlos Mendoza",
    firstName: "Carlos",
    lastName: "Mendoza",
    identificationNumber: "V-10234567",
    birthdate: "1988-04-12",
    address: "Av. Libertador, Piso 3, Caracas",
    phone: "+58 412-2345678",
    password: "tutor123456",
    pets: [
      { name: "Rocky", species: "perro" as const, breed: "Labrador", birthDate: "2021-06-10" },
      { name: "Luna", species: "gato" as const, breed: "Persa", birthDate: "2022-01-20" },
    ],
  },
  {
    email: "ana.rodriguez@thenovapet.com",
    fullName: "Ana Rodríguez",
    firstName: "Ana",
    lastName: "Rodríguez",
    identificationNumber: "V-15678901",
    birthdate: "1992-09-05",
    address: "Calle Sucre, Casa 8, Maracaibo",
    phone: "+58 424-3456789",
    password: "tutor123456",
    pets: [
      { name: "Toby", species: "perro" as const, breed: "Beagle", birthDate: "2020-03-15" },
      { name: "Mía", species: "gato" as const, breed: "Siamés", birthDate: "2021-11-08" },
    ],
  },
  {
    email: "luis.herrera@thenovapet.com",
    fullName: "Luis Herrera",
    firstName: "Luis",
    lastName: "Herrera",
    identificationNumber: "V-20345678",
    birthdate: "1985-12-30",
    address: "Urb. Las Mercedes, Res. Torre A, Valencia",
    phone: "+58 416-4567890",
    password: "tutor123456",
    pets: [
      { name: "Max", species: "perro" as const, breed: "Golden Retriever", birthDate: "2019-07-22" },
      { name: "Coco", species: "perro" as const, breed: "Poodle", birthDate: "2020-05-14" },
      { name: "Simba", species: "gato" as const, breed: "Maine Coon", birthDate: "2021-02-03" },
      { name: "Nala", species: "gato" as const, breed: "Angora", birthDate: "2022-08-19" },
    ],
  },
  {
    email: "sofia.torres@thenovapet.com",
    fullName: "Sofía Torres",
    firstName: "Sofía",
    lastName: "Torres",
    identificationNumber: "V-25456789",
    birthdate: "1995-03-18",
    address: "Av. Bolívar, Apt. 12, Barquisimeto",
    phone: "+58 426-5678901",
    password: "tutor123456",
    pets: [],
  },
  {
    email: "miguel.castillo@thenovapet.com",
    fullName: "Miguel Castillo",
    firstName: "Miguel",
    lastName: "Castillo",
    identificationNumber: "V-30567890",
    birthdate: "1990-07-25",
    address: "Calle Principal, Qta. El Sol, Mérida",
    phone: "+58 414-6789012",
    password: "tutor123456",
    pets: [],
  },
];

async function upsertUser(
  data: typeof TUTORS[0] & { role: "TUTOR" | "VETERINARIAN"; licenseNumber?: string },
  passwordHash: string,
) {
  const exists = await db.query.users.findFirst({ where: eq(users.email, data.email) });

  if (exists) {
    await db.update(users).set({
      fullName: data.fullName,
      firstName: data.firstName,
      lastName: data.lastName,
      identificationNumber: data.identificationNumber,
      birthdate: data.birthdate,
      address: data.address,
      phone: data.phone,
      passwordHash,
      updatedAt: new Date(),
    }).where(eq(users.email, data.email));
    return exists;
  }

  const [created] = await db.insert(users).values({
    email: data.email,
    passwordHash,
    fullName: data.fullName,
    firstName: data.firstName,
    lastName: data.lastName,
    identificationNumber: data.identificationNumber,
    birthdate: data.birthdate,
    address: data.address,
    phone: data.phone,
    role: data.role,
    licenseNumber: data.licenseNumber ?? null,
    faceIdUrl: null,
  }).returning();
  return created;
}

async function seed() {
  try {
    console.log("🌱 Starting seed...");

    // ── Veterinarian ──────────────────────────────────────────────────────────
    const vetHash = await hash(VETERINARIAN.password);
    const vetExists = await db.query.users.findFirst({
      where: eq(users.email, VETERINARIAN.email),
    });

    if (vetExists) {
      await db.update(users).set({
        fullName: VETERINARIAN.fullName,
        firstName: VETERINARIAN.firstName,
        lastName: VETERINARIAN.lastName,
        identificationNumber: VETERINARIAN.identificationNumber,
        birthdate: VETERINARIAN.birthdate,
        address: VETERINARIAN.address,
        phone: VETERINARIAN.phone,
        passwordHash: vetHash,
        licenseNumber: VETERINARIAN.licenseNumber,
        updatedAt: new Date(),
      }).where(eq(users.email, VETERINARIAN.email));
      console.log(`✅ Veterinarian updated: ${VETERINARIAN.email}`);
    } else {
      await db.insert(users).values({
        email: VETERINARIAN.email,
        passwordHash: vetHash,
        fullName: VETERINARIAN.fullName,
        firstName: VETERINARIAN.firstName,
        lastName: VETERINARIAN.lastName,
        identificationNumber: VETERINARIAN.identificationNumber,
        birthdate: VETERINARIAN.birthdate,
        address: VETERINARIAN.address,
        phone: VETERINARIAN.phone,
        role: "VETERINARIAN",
        licenseNumber: VETERINARIAN.licenseNumber,
        faceIdUrl: null,
      });
      console.log(`✅ Veterinarian created: ${VETERINARIAN.email}`);
    }

    // ── Tutors + Pets ─────────────────────────────────────────────────────────
    const tutorPassword = await hash("tutor123456");

    for (const tutorData of TUTORS) {
      const tutor = await upsertUser({ ...tutorData, role: "TUTOR" }, tutorPassword);
      const action = tutorData.pets.length > 0
        ? `(${tutorData.pets.length} mascota${tutorData.pets.length > 1 ? "s" : ""})`
        : "(sin mascotas)";
      console.log(`✅ Tutor upserted: ${tutorData.email} ${action}`);

      for (const petData of tutorData.pets) {
        const petExists = await db.query.pets.findFirst({
          where: (p, { and, eq: deq }) =>
            and(deq(p.tutorId, tutor.id), deq(p.name, petData.name)),
        });

        if (!petExists) {
          await db.insert(pets).values({
            tutorId: tutor.id,
            name: petData.name,
            species: petData.species,
            breed: petData.breed,
            birthDate: petData.birthDate,
            profilePhotoUrl: null,
          });
          console.log(`   🐾 Pet created: ${petData.name}`);
        } else {
          console.log(`   🐾 Pet already exists: ${petData.name}`);
        }
      }
    }

    console.log("\n🎉 Seed completed!");
    console.log("\n📋 Credenciales:");
    console.log(`  Veterinarian → ${VETERINARIAN.email} / ${VETERINARIAN.password}`);
    console.log("  Tutores      → <email> / tutor123456");
    for (const t of TUTORS) {
      const label = t.pets.length > 0 ? `${t.pets.length} mascota(s)` : "sin mascotas";
      console.log(`    • ${t.email} — ${label}`);
    }
    Deno.exit(0);
  } catch (error) {
    console.error("❌ Seed failed:", error);
    Deno.exit(1);
  }
}

seed();
