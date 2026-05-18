import { eq, inArray } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { serviceBookings, type NewServiceBooking } from "../../db/schema.ts";

export class BookingRepository {
  create(input: NewServiceBooking) {
    return db.insert(serviceBookings).values(input).returning().then(([b]) => b!);
  }

  findById(id: string) {
    return db
      .select()
      .from(serviceBookings)
      .where(eq(serviceBookings.id, id))
      .limit(1)
      .then(([b]) => b ?? null);
  }

  findByTutor(tutorId: string) {
    return db
      .select()
      .from(serviceBookings)
      .where(eq(serviceBookings.tutorId, tutorId))
      .orderBy(serviceBookings.scheduledDate);
  }

  findAllActive() {
    return db
      .select()
      .from(serviceBookings)
      .where(inArray(serviceBookings.status, ["PENDING", "CONFIRMED"]))
      .orderBy(serviceBookings.scheduledDate);
  }

  updateStatus(id: string, status: "PENDING" | "CONFIRMED" | "COMPLETED") {
    return db
      .update(serviceBookings)
      .set({ status, updatedAt: new Date() })
      .where(eq(serviceBookings.id, id))
      .returning()
      .then(([b]) => b ?? null);
  }
}
