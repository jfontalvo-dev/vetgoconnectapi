import { z } from "zod";
import { loadSync } from "@std/dotenv";

const envSchema = z.object({
  PORT: z.string().default("8000").transform(Number),
  DENO_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().url().default("postgres://vetgo:vetgo@localhost:5432/the-novapet"),
  JWT_SECRET: z.string().min(16, "JWT_SECRET must be at least 16 chars").default(
    "dev-only-insecure-secret-change-me-in-production-please",
  ),
  JWT_EXPIRES_IN_SECONDS: z.string().default("86400").transform(Number),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
  // GCP Cloud Function URL for OTP email/SMS dispatch (omit in dev to use console fallback)
  GCP_NOTIFICATION_FUNCTION_URL: z.string().url().optional().or(z.literal("").transform(() => undefined)),
  // Shared secret sent in X-Function-Secret header (use OIDC tokens in production)
  GCP_FUNCTION_SECRET: z.string().default(""),
  OTP_EXPIRES_IN_MINUTES: z.string().default("10").transform(Number),
  // ─── Cloud SQL (Cloud Run) ──────────────────────────────────────────────────
  // Unix-socket path injected by Cloud Run when --add-cloudsql-instances is set.
  // Example: /cloudsql/my-project:us-central1:the-novapet-db
  // Leave empty for local / direct-TCP connections.
  DB_SOCKET_PATH: z.string().optional().or(z.literal("").transform(() => undefined)),
  // SSL mode for direct TCP connections. Ignored when DB_SOCKET_PATH is set
  // (the Auth Proxy handles encryption internally).
  DATABASE_SSL: z.enum(["require", "prefer", "disable"]).default("require"),
  // ─── Google Cloud Storage (Phase 5) ──────────────────────────────────────────
  // GCS bucket where uploaded images are stored. The bucket must be public
  // (or use signed URLs) and grant Storage Object Admin to the Cloud Run SA.
  GCS_BUCKET_NAME: z.string().default("the-novapet-media"),
  // Path to a local service account JSON key. Leave empty in Cloud Run — ADC
  // is provided automatically via the metadata server.
  GOOGLE_APPLICATION_CREDENTIALS: z.string().optional().or(z.literal("").transform(() => undefined)),
});

function loadEnv() {
  // Load .env file if it exists
  let envVars = {};
  try {
    envVars = loadSync({ exePath: new URL("../", import.meta.url).pathname });
  } catch {
    // .env file not found, continue with Deno.env
  }

  const raw = {
    PORT: Deno.env.get("PORT") ?? envVars.PORT,
    DENO_ENV: Deno.env.get("DENO_ENV") ?? envVars.DENO_ENV,
    DATABASE_URL: Deno.env.get("DATABASE_URL") ?? envVars.DATABASE_URL,
    JWT_SECRET: Deno.env.get("JWT_SECRET") ?? envVars.JWT_SECRET,
    JWT_EXPIRES_IN_SECONDS: Deno.env.get("JWT_EXPIRES_IN_SECONDS") ?? envVars.JWT_EXPIRES_IN_SECONDS,
    CORS_ORIGIN: Deno.env.get("CORS_ORIGIN") ?? envVars.CORS_ORIGIN,
    GCP_NOTIFICATION_FUNCTION_URL: Deno.env.get("GCP_NOTIFICATION_FUNCTION_URL") ?? envVars.GCP_NOTIFICATION_FUNCTION_URL,
    GCP_FUNCTION_SECRET: Deno.env.get("GCP_FUNCTION_SECRET") ?? envVars.GCP_FUNCTION_SECRET,
    OTP_EXPIRES_IN_MINUTES: Deno.env.get("OTP_EXPIRES_IN_MINUTES") ?? envVars.OTP_EXPIRES_IN_MINUTES,
    DB_SOCKET_PATH: Deno.env.get("DB_SOCKET_PATH") ?? envVars.DB_SOCKET_PATH,
    DATABASE_SSL: Deno.env.get("DATABASE_SSL") ?? envVars.DATABASE_SSL,
    GCS_BUCKET_NAME: Deno.env.get("GCS_BUCKET_NAME") ?? envVars.GCS_BUCKET_NAME,
    GOOGLE_APPLICATION_CREDENTIALS: Deno.env.get("GOOGLE_APPLICATION_CREDENTIALS") ?? envVars.GOOGLE_APPLICATION_CREDENTIALS,
  };

  const parsed = envSchema.safeParse(raw);
  if (!parsed.success) {
    console.error("❌ Invalid environment variables:", parsed.error.format());
    throw new Error("Invalid environment configuration");
  }
  return parsed.data;
}

export const env = loadEnv();
export type Env = typeof env;
