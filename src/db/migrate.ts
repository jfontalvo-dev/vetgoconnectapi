import postgres from "postgres";
import { env } from "../config/env.ts";

/**
 * Simple migration runner: reads schema.sql and executes it against the
 * configured database. For production-grade migrations consider drizzle-kit.
 */
async function migrate() {
  const sql = postgres(env.DATABASE_URL, {
    max: 1,
    connect_timeout: 30,
    idle_timeout: 30,
    ssl: "require",
  });
  const schemaSql = await Deno.readTextFile(new URL("./schema.sql", import.meta.url));

  console.log("→ Applying schema...");
  await sql.unsafe(schemaSql);
  console.log("✓ Schema applied successfully");

  await sql.end();
}

if (import.meta.main) {
  try {
    await migrate();
    Deno.exit(0);
  } catch (err) {
    console.error("✗ Migration failed:", err);
    Deno.exit(1);
  }
}
