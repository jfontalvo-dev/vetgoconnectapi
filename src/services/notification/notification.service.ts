import { and, gte, isNotNull, lte, sql } from "drizzle-orm";
import { db } from "../../db/client.ts";
import { pets, vaccines } from "../../db/schema.ts";
import type { NotificationRepository } from "./notification.repository.ts";

export class NotificationService {
  constructor(private repo: NotificationRepository) {}

  /**
   * Scans for vaccines whose next_dose_date falls within the next `daysAhead`
   * days, and creates a notification record for each affected tutor.
   *
   * Idempotent: skips creation if a notification already exists for that
   * vaccine. Safe to re-run on the same day or across multiple days while
   * the dose stays in the window.
   *
   * @returns the number of notifications created in this run.
   */
  async generateUpcomingVaccineReminders(daysAhead = 7): Promise<number> {
    const today = new Date();
    const threshold = new Date();
    threshold.setDate(today.getDate() + daysAhead);

    const todayStr = today.toISOString().slice(0, 10);
    const thresholdStr = threshold.toISOString().slice(0, 10);

    // Find due vaccines + their tutors in one join.
    const rows = await db
      .select({
        vaccineId: vaccines.id,
        vaccineName: vaccines.vaccineName,
        nextDoseDate: vaccines.nextDoseDate,
        petId: pets.id,
        petName: pets.name,
        tutorId: pets.tutorId,
      })
      .from(vaccines)
      .innerJoin(pets, sql`${vaccines.petId} = ${pets.id}`)
      .where(
        and(
          isNotNull(vaccines.nextDoseDate),
          gte(vaccines.nextDoseDate, todayStr),
          lte(vaccines.nextDoseDate, thresholdStr),
        ),
      );

    let created = 0;
    for (const r of rows) {
      const exists = await this.repo.existsForVaccine(r.vaccineId);
      if (exists) continue;

      await this.repo.create({
        userId: r.tutorId,
        petId: r.petId,
        vaccineId: r.vaccineId,
        title: `Upcoming vaccine: ${r.vaccineName}`,
        message:
          `${r.petName}'s ${r.vaccineName} vaccine is due on ${r.nextDoseDate}.`,
      });
      created++;
    }

    return created;
  }
}
