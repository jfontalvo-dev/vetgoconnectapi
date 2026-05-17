import { assertEquals, assertRejects } from "@std/assert";
import { MedicalHistoryService } from "./medical-history.service.ts";
import { ForbiddenError, NotFoundError } from "../../shared/errors.ts";

// ─── Mock repository factory ────────────────────────────────────────────────
function createMockRepo(
  overrides: Partial<{
    findPetById: (id: string) => Promise<unknown>;
    findConsultationsByPet: (id: string) => Promise<unknown[]>;
    createConsultation: (input: unknown) => Promise<unknown>;
  }> = {},
) {
  return {
    findPetById: overrides.findPetById ?? (() => Promise.resolve(null)),
    findConsultationsByPet: overrides.findConsultationsByPet ??
      (() => Promise.resolve([])),
    createConsultation: overrides.createConsultation ?? (() => Promise.resolve({})),
    // deno-lint-ignore no-explicit-any
  } as any;
}

const TUTOR_A = { userId: "tutor-a", role: "TUTOR" as const };
const TUTOR_B = { userId: "tutor-b", role: "TUTOR" as const };
const VET = { userId: "vet-1", role: "VETERINARIAN" as const };

Deno.test("getPetHistory — TUTOR owning the pet sees the history", async () => {
  const fakePet = { id: "pet-1", tutorId: "tutor-a", name: "Rex" };
  const fakeHistory = [{ id: "c1", diagnosis: "Healthy" }];
  const repo = createMockRepo({
    findPetById: () => Promise.resolve(fakePet),
    findConsultationsByPet: () => Promise.resolve(fakeHistory),
  });
  const svc = new MedicalHistoryService(repo);

  const result = await svc.getPetHistory("pet-1", TUTOR_A);

  assertEquals(result.pet, fakePet);
  assertEquals(result.history, fakeHistory);
});

Deno.test("getPetHistory — TUTOR who does not own the pet is forbidden", async () => {
  const repo = createMockRepo({
    findPetById: () =>
      Promise.resolve({ id: "pet-1", tutorId: "tutor-a", name: "Rex" }),
  });
  const svc = new MedicalHistoryService(repo);

  await assertRejects(
    () => svc.getPetHistory("pet-1", TUTOR_B),
    ForbiddenError,
    "do not have access",
  );
});

Deno.test("getPetHistory — VETERINARIAN has global read access", async () => {
  const fakePet = { id: "pet-1", tutorId: "tutor-a", name: "Rex" };
  const repo = createMockRepo({
    findPetById: () => Promise.resolve(fakePet),
    findConsultationsByPet: () =>
      Promise.resolve([{ id: "c1" }, { id: "c2" }]),
  });
  const svc = new MedicalHistoryService(repo);

  const result = await svc.getPetHistory("pet-1", VET);

  assertEquals(result.history.length, 2);
});

Deno.test("getPetHistory — non-existent pet throws NotFoundError", async () => {
  const repo = createMockRepo({ findPetById: () => Promise.resolve(null) });
  const svc = new MedicalHistoryService(repo);

  await assertRejects(
    () => svc.getPetHistory("missing", VET),
    NotFoundError,
  );
});

Deno.test("createConsultation — TUTOR is forbidden from creating consultations", async () => {
  const repo = createMockRepo({
    findPetById: () => Promise.resolve({ id: "pet-1", tutorId: "tutor-a" }),
  });
  const svc = new MedicalHistoryService(repo);

  await assertRejects(
    () =>
      svc.createConsultation(
        {
          petId: "pet-1",
          consultationDate: new Date(),
          diagnosis: "Test",
        },
        TUTOR_A,
      ),
    ForbiddenError,
    "Only veterinarians",
  );
});

Deno.test("createConsultation — VETERINARIAN successfully creates a record", async () => {
  let captured: Record<string, unknown> | null = null;
  const repo = createMockRepo({
    findPetById: () => Promise.resolve({ id: "pet-1", tutorId: "tutor-a" }),
    createConsultation: (input) => {
      captured = input as Record<string, unknown>;
      return Promise.resolve({ id: "new-consult-id", ...(input as object) });
    },
  });
  const svc = new MedicalHistoryService(repo);

  const result = await svc.createConsultation(
    {
      petId: "pet-1",
      consultationDate: new Date("2026-01-15T10:00:00Z"),
      diagnosis: "Mild dermatitis",
      procedures: "Topical treatment",
    },
    VET,
  );

  assertEquals(captured?.veterinarianId, "vet-1");
  assertEquals(captured?.diagnosis, "Mild dermatitis");
  assertEquals((result as { id: string }).id, "new-consult-id");
});

Deno.test("createConsultation — non-existent pet throws NotFoundError", async () => {
  const repo = createMockRepo({ findPetById: () => Promise.resolve(null) });
  const svc = new MedicalHistoryService(repo);

  await assertRejects(
    () =>
      svc.createConsultation(
        {
          petId: "missing",
          consultationDate: new Date(),
          diagnosis: "Test",
        },
        VET,
      ),
    NotFoundError,
  );
});
