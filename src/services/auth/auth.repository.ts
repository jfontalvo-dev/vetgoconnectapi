import { and, eq, gt, or } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { type NewUser, passwordResets, users } from "../../db/schema.ts";

export class AuthRepository {
  async findByEmail(email: string) {
    const [row] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    return row ?? null;
  }

  async findById(id: string) {
    const [row] = await db.select().from(users).where(eq(users.id, id)).limit(1);
    return row ?? null;
  }

  async findByEmailOrPhone(emailOrPhone: string) {
    const [row] = await db
      .select()
      .from(users)
      .where(
        or(
          eq(users.email, emailOrPhone.toLowerCase()),
          eq(users.phone, emailOrPhone),
        ),
      )
      .limit(1);
    return row ?? null;
  }

  async create(input: NewUser) {
    const [row] = await db.insert(users).values(input).returning();
    return row;
  }

  async updatePasswordHash(userId: string, passwordHash: string) {
    await db
      .update(users)
      .set({ passwordHash, updatedAt: new Date() })
      .where(eq(users.id, userId));
  }

  // ─── Password-reset OTP ────────────────────────────────────────────────────

  async createPasswordReset(emailOrPhone: string, code: string, expiresAt: Date) {
    const normalized = emailOrPhone.toLowerCase();
    // Invalidate any existing codes for this recipient before inserting a new one
    await db.delete(passwordResets).where(eq(passwordResets.emailOrPhone, normalized));
    const [row] = await db
      .insert(passwordResets)
      .values({ emailOrPhone: normalized, code, expiresAt })
      .returning();
    return row;
  }

  async findValidPasswordReset(emailOrPhone: string, code: string) {
    const [row] = await db
      .select()
      .from(passwordResets)
      .where(
        and(
          eq(passwordResets.emailOrPhone, emailOrPhone.toLowerCase()),
          eq(passwordResets.code, code),
          gt(passwordResets.expiresAt, new Date()),
        ),
      )
      .limit(1);
    return row ?? null;
  }

  async deletePasswordReset(emailOrPhone: string) {
    await db
      .delete(passwordResets)
      .where(eq(passwordResets.emailOrPhone, emailOrPhone.toLowerCase()));
  }
}
