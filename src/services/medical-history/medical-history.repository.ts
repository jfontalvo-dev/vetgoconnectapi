import { desc, eq } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { consultations, pets } from "../../db/schema.ts";

export class MedicalHistoryRepository {
  async findPetById(petId: string) {
    const [pet] = await db.select().from(pets).where(eq(pets.id, petId)).limit(1);
    return pet ?? null;
  }

  async findConsultationsByPet(petId: string) {
    return await db
      .select()
      .from(consultations)
      .where(eq(consultations.petId, petId))
      .orderBy(desc(consultations.consultationDate));
  }

  async createConsultation(input: {
    petId: string;
    veterinarianId: string;
    consultationDate: Date;
    diagnosis: string;
    procedures?: string;
    notes?: string;
    servicesRendered?: string[];
    nextRecommendedServices?: string[];
    proofPhotosUrls?: string[];
  }) {
    const [row] = await db
      .insert(consultations)
      .values({
        petId: input.petId,
        veterinarianId: input.veterinarianId,
        consultationDate: input.consultationDate,
        diagnosis: input.diagnosis,
        procedures: input.procedures ?? null,
        notes: input.notes ?? null,
        servicesRendered: input.servicesRendered ?? null,
        nextRecommendedServices: input.nextRecommendedServices ?? null,
        proofPhotosUrls: input.proofPhotosUrls ?? null,
      })
      .returning();
    return row;
  }
}
