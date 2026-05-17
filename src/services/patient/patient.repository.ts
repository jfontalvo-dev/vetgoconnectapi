import { and, desc, eq, ilike } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { consultations, pets, users, vaccines } from "../../db/schema.ts";

export interface PatientFilter {
  petName?: string;
  tutorName?: string;
}

export class PatientRepository {
  /**
   * Returns all pets joined with their tutor, optionally filtered by pet name
   * and/or tutor full name (case-insensitive partial match).
   */
  async findPatients(filters: PatientFilter) {
    const conditions = [
      filters.petName ? ilike(pets.name, `%${filters.petName}%`) : undefined,
      filters.tutorName ? ilike(users.fullName, `%${filters.tutorName}%`) : undefined,
    ].filter((c): c is NonNullable<typeof c> => c !== undefined);

    return await db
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
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(pets.createdAt));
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
