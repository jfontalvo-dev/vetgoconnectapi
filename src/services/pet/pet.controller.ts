import type { Context } from "hono";
import { PetService } from "./pet.service.ts";
import { PetRepository } from "./pet.repository.ts";
import { createPetSchema } from "./pet.schemas.ts";
import { ValidationError } from "../../shared/errors.ts";
import type { AppVariables } from "../../shared/types.ts";

const service = new PetService(new PetRepository());

export async function listPetsHandler(c: Context<{ Variables: AppVariables }>) {
  const user = c.get("user");
  const pets = await service.list({ userId: user.id, role: user.role });
  return c.json({ data: pets });
}

export async function getPetHandler(c: Context<{ Variables: AppVariables }>) {
  const user = c.get("user");
  const petId = c.req.param("id");
  const pet = await service.getById(petId, { userId: user.id, role: user.role });
  return c.json({ data: pet });
}

export async function createPetHandler(c: Context<{ Variables: AppVariables }>) {
  const user = c.get("user");
  const body = await c.req.json().catch(() => null);
  const parsed = createPetSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues.map((i) => i.message).join("; "));
  }

  const pet = await service.create(parsed.data, { userId: user.id, role: user.role });
  return c.json({ data: pet }, 201);
}
