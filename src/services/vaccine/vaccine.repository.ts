import { desc, eq } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { pets, vaccines } from "../../db/schema.ts";

export class VaccineRepository {
  async findById(id: string) {
    const [row] = await db.select().from(vaccines).where(eq(vaccines.id, id)).limit(1);
    return row ?? null;
  }

  async findPetById(petId: string) {
    const [pet] = await db.select().from(pets).where(eq(pets.id, petId)).limit(1);
    return pet ?? null;
  }

  async findByPet(petId: string) {
    return await db
      .select()
      .from(vaccines)
      .where(eq(vaccines.petId, petId))
      .orderBy(desc(vaccines.applicationDate));
  }

  async create(input: {
    petId: string;
    veterinarianId: string;
    vaccineName: string;
    applicationDate: string;
    nextDoseDate?: string;
    notes?: string;
  }) {
    const [row] = await db
      .insert(vaccines)
      .values({
        petId: input.petId,
        veterinarianId: input.veterinarianId,
        vaccineName: input.vaccineName,
        applicationDate: input.applicationDate,
        nextDoseDate: input.nextDoseDate ?? null,
        notes: input.notes ?? null,
      })
      .returning();
    return row;
  }

  async update(
    id: string,
    patch: Partial<{
      vaccineName: string;
      applicationDate: string;
      nextDoseDate: string | null;
      notes: string | null;
    }>,
  ) {
    const [row] = await db.update(vaccines).set(patch).where(eq(vaccines.id, id)).returning();
    return row ?? null;
  }

  async delete(id: string) {
    const [row] = await db.delete(vaccines).where(eq(vaccines.id, id)).returning();
    return row ?? null;
  }
}
