import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import * as schema from "./schema.ts";
import { env } from "../config/env.ts";

/**
 * Builds a postgres.js connection pool supporting two deployment modes:
 *
 * ① Cloud SQL Auth Proxy — Unix socket (Cloud Run + --add-cloudsql-instances)
 *    Set DB_SOCKET_PATH=/cloudsql/PROJECT:REGION:INSTANCE.
 *    The proxy handles TLS internally, so `ssl` is disabled for the socket hop.
 *    DATABASE_URL still carries the credentials and database name.
 *
 * ② Direct TCP — local dev, Cloud SQL private IP over VPC, or any PG server.
 *    Leave DB_SOCKET_PATH empty; DATABASE_URL is used as-is.
 *    DATABASE_SSL defaults to "require" (encrypted connection).
 */
function buildClient() {
  const socketPath = env.DB_SOCKET_PATH;

  if (socketPath) {
    // Parse credentials from DATABASE_URL but route the connection through
    // the Unix socket that the Cloud SQL Auth Proxy mounts at socketPath.
    const url = new URL(env.DATABASE_URL);
    return postgres({
      host: socketPath,
      database: url.pathname.replace(/^\//, ""), // strip leading "/"
      username: url.username,
      password: decodeURIComponent(url.password),
      max: 10,
      idle_timeout: 20,
      connect_timeout: 10,
      ssl: false, // Auth Proxy encrypts the connection; no double-TLS needed
    });
  }

  // Standard TCP connection — ssl controlled by DATABASE_SSL env var
  const sslOption = env.DATABASE_SSL === "disable" ? false : env.DATABASE_SSL;
  return postgres(env.DATABASE_URL, {
    max: 10,
    idle_timeout: 20,
    connect_timeout: 10,
    ssl: sslOption as "require" | "prefer" | false,
  });
}

const queryClient = buildClient();

export const db = drizzle(queryClient, { schema });
export { schema };

/** Graceful shutdown — drain the pool within 5 s. Called on SIGTERM. */
export async function closeDb(): Promise<void> {
  await queryClient.end({ timeout: 5 });
}
