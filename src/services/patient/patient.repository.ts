import { SQL, and, count, desc, eq, ilike } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { consultations, pets, users, vaccines } from "../../db/schema.ts";

export interface PatientFilter {
  petName?: string;
  tutorName?: string;
  species?: "perro" | "gato";
  breed?: string;
}

export interface PatientPage {
  data: PatientRow[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PatientRow {
  pet: {
    id: string;
    name: string;
    species: "perro" | "gato";
    breed: string | null;
    birthDate: string | null;
    createdAt: Date;
  };
  tutor: {
    id: string;
    fullName: string;
    email: string;
    phone: string | null;
    identificationNumber: string | null;
  };
}

export class PatientRepository {
  #buildWhere(filters: PatientFilter): SQL | undefined {
    const conditions = [
      filters.petName ? ilike(pets.name, `%${filters.petName}%`) : undefined,
      filters.tutorName ? ilike(users.fullName, `%${filters.tutorName}%`) : undefined,
      filters.species ? eq(pets.species, filters.species) : undefined,
      filters.breed ? ilike(pets.breed, `%${filters.breed}%`) : undefined,
    ].filter((c): c is SQL => c !== undefined);

    return conditions.length > 0 ? and(...conditions) : undefined;
  }

  async findPatients(filters: PatientFilter, page = 1, limit = 20): Promise<PatientPage> {
    const where = this.#buildWhere(filters);

    const [rows, totals] = await Promise.all([
      db
        .select({
          pet: {
            id: pets.id,
            name: pets.name,
            species: pets.species,
            breed: pets.breed,
            birthDate: pets.birthDate,
            createdAt: pets.createdAt,
          },
          tutor: {
            id: users.id,
            fullName: users.fullName,
            email: users.email,
            phone: users.phone,
            identificationNumber: users.identificationNumber,
          },
        })
        .from(pets)
        .innerJoin(users, eq(pets.tutorId, users.id))
        .where(where)
        .orderBy(desc(pets.createdAt))
        .limit(limit)
        .offset((page - 1) * limit),
      db
        .select({ value: count() })
        .from(pets)
        .innerJoin(users, eq(pets.tutorId, users.id))
        .where(where),
    ]);

    const total = Number(totals[0]?.value ?? 0);
    return { data: rows as PatientRow[], total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async findPetById(petId: string) {
    const [row] = await db.select().from(pets).where(eq(pets.id, petId)).limit(1);
    return row ?? null;
  }

  async findPetVaccines(petId: string) {
    return await db
      .select({
        id: vaccines.id,
        vaccineName: vaccines.vaccineName,
        applicationDate: vaccines.applicationDate,
        nextDoseDate: vaccines.nextDoseDate,
        notes: vaccines.notes,
        createdAt: vaccines.createdAt,
      })
      .from(vaccines)
      .where(eq(vaccines.petId, petId))
      .orderBy(desc(vaccines.applicationDate));
  }

  async findPetConsultations(petId: string) {
    return await db
      .select({
        id: consultations.id,
        consultationDate: consultations.consultationDate,
        diagnosis: consultations.diagnosis,
        procedures: consultations.procedures,
        notes: consultations.notes,
        createdAt: consultations.createdAt,
      })
      .from(consultations)
      .where(eq(consultations.petId, petId))
      .orderBy(desc(consultations.consultationDate));
  }
}
