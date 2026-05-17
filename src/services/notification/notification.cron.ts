import { NotificationService } from "./notification.service.ts";
import { NotificationRepository } from "./notification.repository.ts";
import {
  VACCINE_CRON_SCHEDULE,
  VACCINE_REMINDER_WINDOW_DAYS,
} from "../../config/constants.ts";

const notifications = new NotificationService(new NotificationRepository());

/**
 * Registers all scheduled jobs for the notification service.
 * Call once at app bootstrap (see main.ts).
 *
 * `Deno.cron(name, cronExpression, handler)` — requires --unstable-cron.
 * Schedule: every day at 08:00 UTC.
 */
export function registerNotificationCrons() {
  Deno.cron("vaccine-reminders-daily", VACCINE_CRON_SCHEDULE, async () => {
    const started = Date.now();
    try {
      const created = await notifications.generateUpcomingVaccineReminders(
        VACCINE_REMINDER_WINDOW_DAYS,
      );
      console.log(
        `[cron:vaccine-reminders] Created ${created} notifications in ${
          Date.now() - started
        }ms`,
      );
    } catch (err) {
      console.error("[cron:vaccine-reminders] Failed:", err);
    }
  });
}
