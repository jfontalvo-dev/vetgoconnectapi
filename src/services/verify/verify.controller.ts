import type { Context } from "hono";
import { VerifyRepository } from "./verify.repository.ts";
import { NotFoundError } from "../../shared/errors.ts";
import { ok } from "../../shared/http.ts";

const repo = new VerifyRepository();

const DUE_SOON_DAYS = 30;

type VaccineStatus = "UP_TO_DATE" | "DUE_SOON" | "OVERDUE";

function classifyVaccine(nextDoseDate: string | null | undefined): VaccineStatus {
  if (!nextDoseDate) return "UP_TO_DATE";
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(nextDoseDate);
  if (due < today) return "OVERDUE";
  const daysLeft = (due.getTime() - today.getTime()) / 86_400_000;
  return daysLeft <= DUE_SOON_DAYS ? "DUE_SOON" : "UP_TO_DATE";
}

/**
 * Public QR-verification endpoint — no authentication required.
 * Returns a sanitized vaccination summary suitable for scanning a QR code.
 * No PII beyond the pet's public card data is exposed.
 */
export async function verifyPetCardHandler(c: Context) {
  const petId = c.req.param("petId");

  const [pet, rawVaccines] = await Promise.all([
    repo.findPetSummary(petId),
    repo.findPetVaccines(petId),
  ]);

  if (!pet) throw new NotFoundError("Pet");

  const vaccines = rawVaccines.map((v) => ({
    vaccineName: v.vaccineName,
    applicationDate: v.applicationDate,
    nextDoseDate: v.nextDoseDate ?? null,
    status: classifyVaccine(v.nextDoseDate),
  }));

  const summary = {
    total: vaccines.length,
    upToDate: vaccines.filter((v) => v.status === "UP_TO_DATE").length,
    dueSoon: vaccines.filter((v) => v.status === "DUE_SOON").length,
    overdue: vaccines.filter((v) => v.status === "OVERDUE").length,
  };

  return ok(c, {
    petId: pet.id,
    petName: pet.name,
    species: pet.species,
    breed: pet.breed ?? null,
    birthDate: pet.birthDate ?? null,
    vaccinationSummary: summary,
    vaccines,
    verifiedAt: new Date().toISOString(),
  });
}
