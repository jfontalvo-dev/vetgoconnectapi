import { eq } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { type NewUser, users } from "../../db/schema.ts";

export class AuthRepository {
  async findByEmail(email: string) {
    const [row] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    return row ?? null;
  }

  async findById(id: string) {
    const [row] = await db.select().from(users).where(eq(users.id, id)).limit(1);
    return row ?? null;
  }

  async create(input: NewUser) {
    const [row] = await db.insert(users).values(input).returning();
    return row;
  }
}
