import type { Context } from "hono";
import { VaccineService } from "./vaccine.service.ts";
import { VaccineRepository } from "./vaccine.repository.ts";
import { createVaccineSchema, updateVaccineSchema } from "./vaccine.schemas.ts";
import { ValidationError } from "../../shared/errors.ts";
import type { AppVariables } from "../../shared/types.ts";

const service = new VaccineService(new VaccineRepository());

export async function getVaccinesHandler(c: Context<{ Variables: AppVariables }>) {
  const petId = c.req.param("petId");
  const user = c.get("user");
  const list = await service.listByPet(petId, { userId: user.id, role: user.role });
  return c.json({ data: list });
}

export async function createVaccineHandler(c: Context<{ Variables: AppVariables }>) {
  const petId = c.req.param("petId");
  const user = c.get("user");
  const body = await c.req.json().catch(() => null);

  const parsed = createVaccineSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues.map((i) => i.message).join("; "));
  }

  const vaccine = await service.create(
    { petId, ...parsed.data },
    { userId: user.id, role: user.role },
  );
  return c.json({ data: vaccine }, 201);
}

export async function updateVaccineHandler(c: Context<{ Variables: AppVariables }>) {
  const id = c.req.param("vaccineId");
  const user = c.get("user");
  const body = await c.req.json().catch(() => null);

  const parsed = updateVaccineSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues.map((i) => i.message).join("; "));
  }

  const updated = await service.update(id, parsed.data, {
    userId: user.id,
    role: user.role,
  });
  return c.json({ data: updated });
}

export async function deleteVaccineHandler(c: Context<{ Variables: AppVariables }>) {
  const id = c.req.param("vaccineId");
  const user = c.get("user");
  await service.delete(id, { userId: user.id, role: user.role });
  return c.body(null, 204);
}
