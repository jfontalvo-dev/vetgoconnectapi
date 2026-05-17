Deno.env.set("JWT_SECRET", "test-secret-key-for-integration-min-32-chars-long");
Deno.env.set("DENO_ENV", "test");

import { assertEquals } from "@std/assert";
import { app } from "../../src/main.ts";
import { signTestToken } from "./helpers/test-tokens.ts";

Deno.test("Integration: Medical history route permissions", async (t) => {
  await t.step("Unauthenticated GET /history → 401", async () => {
    const res = await app.request(
      "/api/pets/00000000-0000-0000-0000-000000000099/history",
      { method: "GET" },
    );
    assertEquals(res.status, 401);
  });

  await t.step("TUTOR cannot POST a consultation (403)", async () => {
    const token = await signTestToken({
      userId: "00000000-0000-0000-0000-000000000001",
      email: "tutor@test.com",
      role: "TUTOR",
    });

    const res = await app.request(
      "/api/pets/00000000-0000-0000-0000-000000000099/consultations",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          consultationDate: new Date().toISOString(),
          diagnosis: "checkup",
        }),
      },
    );

    assertEquals(res.status, 403);
    const body = await res.json();
    assertEquals(body.error.code, "FORBIDDEN");
  });
});
