import { and, eq, ilike, or } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { users } from "../../db/schema.ts";

export interface UpdateProfileInput {
  fullName?: string;
  firstName?: string;
  lastName?: string;
  birthdate?: string;
  address?: string;
  phone?: string;
  faceIdUrl?: string;
}

export class UserRepository {
  async findById(id: string) {
    const [row] = await db.select().from(users).where(eq(users.id, id)).limit(1);
    return row ?? null;
  }

  async searchTutors(q: string) {
    const term = `%${q}%`;
    return await db
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        phone: users.phone,
        identificationNumber: users.identificationNumber,
      })
      .from(users)
      .where(
        and(
          eq(users.role, "TUTOR"),
          or(
            ilike(users.email, term),
            ilike(users.fullName, term),
            ilike(users.identificationNumber, term),
          ),
        ),
      )
      .limit(10);
  }

  async findTutorById(id: string) {
    const [row] = await db
      .select({
        id: users.id,
        fullName: users.fullName,
        email: users.email,
        phone: users.phone,
        identificationNumber: users.identificationNumber,
        role: users.role,
      })
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    return row ?? null;
  }

  async updateProfile(userId: string, input: UpdateProfileInput) {
    const [row] = await db
      .update(users)
      .set({ ...input, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();
    return row;
  }
}
