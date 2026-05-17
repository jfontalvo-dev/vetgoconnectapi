import { desc, eq } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { type NewPet, pets } from "../../db/schema.ts";

export class PetRepository {
  async findById(id: string) {
    const [row] = await db.select().from(pets).where(eq(pets.id, id)).limit(1);
    return row ?? null;
  }

  async findByTutor(tutorId: string) {
    return await db
      .select()
      .from(pets)
      .where(eq(pets.tutorId, tutorId))
      .orderBy(desc(pets.createdAt));
  }

  async findAll() {
    return await db.select().from(pets).orderBy(desc(pets.createdAt));
  }

  async create(input: NewPet) {
    const [row] = await db.insert(pets).values(input).returning();
    return row;
  }
}
