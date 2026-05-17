import type { Context } from "hono";
import { PatientRepository } from "./patient.repository.ts";
import { PatientService } from "./patient.service.ts";
import { ok } from "../../shared/http.ts";

const service = new PatientService(new PatientRepository());

export async function listPatientsHandler(c: Context) {
  const user = c.get("user");

  // Extract optional query-string filters (empty string → undefined → no filter)
  const petName = c.req.query("petName") || undefined;
  const tutorName = c.req.query("tutorName") || undefined;

  const patients = await service.listPatients(user.role, { petName, tutorName });
  return ok(c, patients);
}

export async function getPetServicesHandler(c: Context) {
  const user = c.get("user");
  const petId = c.req.param("petId");

  const result = await service.getPetServices(user.role, petId);
  return ok(c, result);
}
