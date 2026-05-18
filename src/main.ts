import { Hono } from "hono";
import { logger } from "hono/logger";
import { cors } from "hono/cors";
import { authRouter } from "./services/auth/auth.routes.ts";
import { petRouter } from "./services/pet/pet.routes.ts";
import { medicalHistoryRouter } from "./services/medical-history/medical-history.routes.ts";
import { vaccineRouter } from "./services/vaccine/vaccine.routes.ts";
import { bookingRouter } from "./services/booking/booking.routes.ts";
import { patientRouter } from "./services/patient/patient.routes.ts";
import { verifyRouter } from "./services/verify/verify.routes.ts";
import { userRouter } from "./services/users/user.routes.ts";
import { errorHandler } from "./middleware/error.middleware.ts";
import { closeDb } from "./db/client.ts";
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
app.route("/api", patientRouter);
app.route("/api", verifyRouter);
app.route("/api", userRouter);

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
  // hostname: "0.0.0.0" is required for Cloud Run — it must listen on all
  // interfaces, not just loopback.  PORT is injected at runtime by Cloud Run.
  const server = Deno.serve({ port: env.PORT, hostname: "0.0.0.0" }, app.fetch);
  console.log(`✓ The Novapet API listening on 0.0.0.0:${env.PORT}`);

  // Graceful shutdown: Cloud Run sends SIGTERM before terminating the container.
  // We drain in-flight requests and close the DB pool within the 10 s window.
  Deno.addSignalListener("SIGTERM", async () => {
    console.log("SIGTERM received — shutting down gracefully...");
    await server.shutdown(); // stop accepting new requests; drain existing ones
    await closeDb();         // flush the connection pool
    Deno.exit(0);
  });
}

export { app };
