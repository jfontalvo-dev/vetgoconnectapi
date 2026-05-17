import { Hono } from "hono";
import { logger } from "hono/logger";
import { cors } from "hono/cors";
import { authRouter } from "./services/auth/auth.routes.ts";
import { petRouter } from "./services/pet/pet.routes.ts";
import { medicalHistoryRouter } from "./services/medical-history/medical-history.routes.ts";
import { vaccineRouter } from "./services/vaccine/vaccine.routes.ts";
import { bookingRouter } from "./services/booking/booking.routes.ts";
import { errorHandler } from "./middleware/error.middleware.ts";
import { registerNotificationCrons } from "./services/notification/notification.cron.ts";
import { env } from "./config/env.ts";
import type { AppVariables } from "./shared/types.ts";

const app = new Hono<{ Variables: AppVariables }>();

// ─── Global middleware ──────────────────────────────────────────────────────
app.use("*", logger());
app.use(
  "*",
  cors({
    origin: env.CORS_ORIGIN.split(",").map((s) => s.trim()),
    credentials: true,
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization"],
  }),
);

// ─── Health ─────────────────────────────────────────────────────────────────
app.get("/health", (c) => c.json({ status: "ok", timestamp: new Date().toISOString() }));

// ─── Routes ─────────────────────────────────────────────────────────────────
app.route("/api/auth", authRouter);
app.route("/api", petRouter);
app.route("/api", medicalHistoryRouter);
app.route("/api", vaccineRouter);
app.route("/api", bookingRouter);

// ─── Error handler (must be last) ───────────────────────────────────────────
app.onError(errorHandler);

// ─── Scheduled jobs ─────────────────────────────────────────────────────────
// Skipped in test env because Deno.cron requires --unstable-cron and would
// otherwise stay alive during integration test runs.
if (env.DENO_ENV !== "test") {
  try {
    registerNotificationCrons();
  } catch (err) {
    console.warn("[bootstrap] Cron registration skipped:", (err as Error).message);
  }
}

// ─── Start server (only when run directly, not when imported in tests) ──────
if (import.meta.main) {
  Deno.serve({ port: env.PORT }, app.fetch);
  console.log(`✓ VetGoConnect API running on http://localhost:${env.PORT}`);
}

export { app };
