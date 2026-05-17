import { z } from "zod";
import { loadSync } from "@std/dotenv";

const envSchema = z.object({
  PORT: z.string().default("8000").transform(Number),
  DENO_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().url().default("postgres://vetgo:vetgo@localhost:5432/vetgoconnect"),
  JWT_SECRET: z.string().min(16, "JWT_SECRET must be at least 16 chars").default(
    "dev-only-insecure-secret-change-me-in-production-please",
  ),
  JWT_EXPIRES_IN_SECONDS: z.string().default("86400").transform(Number),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),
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
