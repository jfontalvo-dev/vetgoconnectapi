/** Days before next vaccine dose to start sending reminders. */
export const VACCINE_REMINDER_WINDOW_DAYS = 7;

/** Cron expression for the daily reminder generator (08:00 UTC). */
export const VACCINE_CRON_SCHEDULE = "0 8 * * *";
