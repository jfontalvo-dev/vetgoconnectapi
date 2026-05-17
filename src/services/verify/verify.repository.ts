import { eq } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { pets, vaccines } from "../../db/schema.ts";

export class VerifyRepository {
  async findPetSummary(petId: string) {
    const [pet] = await db
      .select({
        id: pets.id,
        name: pets.name,
        species: pets.species,
        breed: pets.breed,
        birthDate: pets.birthDate,
      })
      .from(pets)
      .where(eq(pets.id, petId))
      .limit(1);
    return pet ?? null;
  }

  async findPetVaccines(petId: string) {
    return await db
      .select({
        vaccineName: vaccines.vaccineName,
        applicationDate: vaccines.applicationDate,
        nextDoseDate: vaccines.nextDoseDate,
      })
      .from(vaccines)
      .where(eq(vaccines.petId, petId));
  }
}
