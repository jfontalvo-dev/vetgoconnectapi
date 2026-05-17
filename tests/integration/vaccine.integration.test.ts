// Environment must be set BEFORE importing the app — the env module
// captures values at import time.
Deno.env.set("JWT_SECRET", "test-secret-key-for-integration-min-32-chars-long");
Deno.env.set("DENO_ENV", "test");

import { assertEquals } from "@std/assert";
import { app } from "../../src/main.ts";
import { signTestToken } from "./helpers/test-tokens.ts";

Deno.test("Integration: Role Middleware on POST /api/pets/:petId/vaccines", async (t) => {
  await t.step("TUTOR is BLOCKED (403)", async () => {
    const token = await signTestToken({
      userId: "00000000-0000-0000-0000-000000000001",
      email: "tutor@test.com",
      role: "TUTOR",
    });

    const res = await app.request(
      "/api/pets/00000000-0000-0000-0000-000000000099/vaccines",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          vaccineName: "Rabies",
          applicationDate: "2026-05-16",
          nextDoseDate: "2027-05-16",
        }),
      },
    );

    assertEquals(res.status, 403);
    const body = await res.json();
    assertEquals(body.error.code, "FORBIDDEN");
  });

  await t.step("Request WITHOUT token is rejected (401)", async () => {
    const res = await app.request(
      "/api/pets/00000000-0000-0000-0000-000000000099/vaccines",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vaccineName: "Rabies",
          applicationDate: "2026-05-16",
        }),
      },
    );

    assertEquals(res.status, 401);
    const body = await res.json();
    assertEquals(body.error.code, "UNAUTHORIZED");
  });

  await t.step("Invalid token is rejected (401)", async () => {
    const res = await app.request(
      "/api/pets/00000000-0000-0000-0000-000000000099/vaccines",
      {
        method: "POST",
        headers: {
          "Authorization": "Bearer not-a-real-token",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          vaccineName: "Rabies",
          applicationDate: "2026-05-16",
        }),
      },
    );

    assertEquals(res.status, 401);
  });

  await t.step("VETERINARIAN passes the role middleware (no 401/403)", async () => {
    const token = await signTestToken({
      userId: "00000000-0000-0000-0000-000000000002",
      email: "vet@test.com",
      role: "VETERINARIAN",
    });

    const res = await app.request(
      "/api/pets/00000000-0000-0000-0000-000000000099/vaccines",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          vaccineName: "Rabies",
          applicationDate: "2026-05-16",
        }),
      },
    );

    // We don't assert 201 because the test DB may not have the pet — what
    // matters for THIS test is that role middleware did not block. A 404
    // (pet not found) or 500 (no DB) both prove the role check passed.
    assertEquals(res.status === 401 || res.status === 403, false);
  });
});

Deno.test("Integration: Role Middleware on PUT /api/vaccines/:id", async (t) => {
  await t.step("TUTOR cannot update vaccines (403)", async () => {
    const token = await signTestToken({
      userId: "00000000-0000-0000-0000-000000000001",
      email: "tutor@test.com",
      role: "TUTOR",
    });

    const res = await app.request(
      "/api/vaccines/00000000-0000-0000-0000-000000000099",
      {
        method: "PUT",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ vaccineName: "Updated" }),
      },
    );

    assertEquals(res.status, 403);
  });
});

Deno.test("Integration: Role Middleware on DELETE /api/vaccines/:id", async (t) => {
  await t.step("TUTOR cannot delete vaccines (403)", async () => {
    const token = await signTestToken({
      userId: "00000000-0000-0000-0000-000000000001",
      email: "tutor@test.com",
      role: "TUTOR",
    });

    const res = await app.request(
      "/api/vaccines/00000000-0000-0000-0000-000000000099",
      {
        method: "DELETE",
        headers: { "Authorization": `Bearer ${token}` },
      },
    );

    assertEquals(res.status, 403);
  });
});
