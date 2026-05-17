import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "./schema.ts";
import { env } from "../config/env.ts";

/**
 * Single shared postgres.js connection pool.
 * `max: 10` is sensible for a small/medium API; tune per deployment.
 */
const queryClient = postgres(env.DATABASE_URL, {
  max: 10,
  idle_timeout: 20,
  connect_timeout: 10,
  ssl: "require",
});

export const db = drizzle(queryClient, { schema });
export { schema };

/** Graceful shutdown — close the pool. */
export async function closeDb(): Promise<void> {
  await queryClient.end({ timeout: 5 });
}
