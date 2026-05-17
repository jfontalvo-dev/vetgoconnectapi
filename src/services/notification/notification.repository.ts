import { desc, eq } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { notifications } from "../../db/schema.ts";

export class NotificationRepository {
  async existsForVaccine(vaccineId: string): Promise<boolean> {
    const [row] = await db
      .select({ id: notifications.id })
      .from(notifications)
      .where(eq(notifications.vaccineId, vaccineId))
      .limit(1);
    return !!row;
  }

  async create(input: {
    userId: string;
    petId: string;
    vaccineId: string;
    title: string;
    message: string;
  }) {
    const [row] = await db.insert(notifications).values(input).returning();
    return row;
  }

  async listForUser(userId: string) {
    return await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt));
  }
}
