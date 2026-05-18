import type { Context } from "hono";
import { PatientRepository } from "./patient.repository.ts";
import { PatientService } from "./patient.service.ts";
import { ok } from "../../shared/http.ts";
import type { AppVariables } from "../../shared/types.ts";

const service = new PatientService(new PatientRepository());

const MAX_LIMIT = 100;
const DEFAULT_LIMIT = 20;

export async function listPatientsHandler(c: Context<{ Variables: AppVariables }>) {
  const user = c.get("user");

  const petName = c.req.query("petName") || undefined;
  const tutorName = c.req.query("tutorName") || undefined;
  const breedParam = c.req.query("breed") || undefined;
  const speciesParam = c.req.query("species") || undefined;

  // Validate species if provided — only 'perro' or 'gato' are valid.
  const species =
    speciesParam === "perro" || speciesParam === "gato" ? speciesParam : undefined;

  const page = Math.max(1, parseInt(c.req.query("page") ?? "1", 10) || 1);
  const limit = Math.min(
    MAX_LIMIT,
    Math.max(1, parseInt(c.req.query("limit") ?? String(DEFAULT_LIMIT), 10) || DEFAULT_LIMIT),
  );

  const result = await service.listPatients(
    user.role,
    { petName, tutorName, species, breed: breedParam },
    page,
    limit,
  );
  return ok(c, result);
}

export async function getPetServicesHandler(c: Context<{ Variables: AppVariables }>) {
  const user = c.get("user");
  const petId = c.req.param("petId");

  const result = await service.getPetServices(user.role, petId);
  return ok(c, result);
}
