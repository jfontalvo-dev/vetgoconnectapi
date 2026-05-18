import type { Context } from "hono";
import { PetService } from "./pet.service.ts";
import { PetRepository } from "./pet.repository.ts";
import { AuthRepository } from "../auth/auth.repository.ts";
import {
  createPetSchema,
  registerPetForTutorSchema,
  registerTutorWithPetSchema,
  updatePetSchema,
} from "./pet.schemas.ts";
import { ValidationError } from "../../shared/errors.ts";
import type { AppVariables } from "../../shared/types.ts";
import { storageService } from "../storage/storage.service.ts";

const service = new PetService(new PetRepository(), new AuthRepository());

export async function registerPetForTutorHandler(c: Context<{ Variables: AppVariables }>) {
  const body = await c.req.json().catch(() => null);
  const parsed = registerPetForTutorSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues.map((i) => i.message).join("; "));
  }
  const result = await service.registerPetForTutor(parsed.data);
  return c.json({ data: result }, 201);
}

export async function registerTutorWithPetHandler(c: Context<{ Variables: AppVariables }>) {
  const body = await c.req.json().catch(() => null);
  const parsed = registerTutorWithPetSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues.map((i) => i.message).join("; "));
  }
  const result = await service.registerTutorWithPet(parsed.data);
  return c.json({ data: result }, 201);
}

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
  const ct = c.req.header("content-type") ?? "";

  let bodyRecord: Record<string, unknown>;
  let profilePhotoUrl: string | undefined;

  if (ct.includes("multipart/form-data")) {
    const form = await c.req.formData();
    bodyRecord = {};
    for (const [key, value] of form.entries()) {
      if (typeof value === "string") bodyRecord[key] = value;
    }
    const photoFile = form.get("profilePhoto");
    if (photoFile instanceof File && photoFile.size > 0) {
      profilePhotoUrl = await storageService.uploadFile(photoFile, "pet-photos");
    }
  } else {
    bodyRecord = await c.req.json().catch(() => null) ?? {};
  }

  const parsed = createPetSchema.safeParse(bodyRecord);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues.map((i) => i.message).join("; "));
  }

  const pet = await service.create(
    { ...parsed.data, ...(profilePhotoUrl !== undefined ? { profilePhotoUrl } : {}) },
    { userId: user.id, role: user.role },
  );
  return c.json({ data: pet }, 201);
}

// PUT /api/pets/:petId
// Accepts multipart/form-data (with optional profilePhoto file) or JSON.
export async function updatePetHandler(c: Context<{ Variables: AppVariables }>) {
  const user = c.get("user");
  const petId = c.req.param("petId");
  const ct = c.req.header("content-type") ?? "";

  let bodyRecord: Record<string, unknown>;
  let profilePhotoUrl: string | undefined;

  if (ct.includes("multipart/form-data")) {
    const form = await c.req.formData();
    bodyRecord = {};
    for (const [key, value] of form.entries()) {
      if (typeof value === "string") bodyRecord[key] = value;
    }

    const photoFile = form.get("profilePhoto");
    if (photoFile instanceof File && photoFile.size > 0) {
      profilePhotoUrl = await storageService.uploadFile(photoFile, "pet-photos");
    }
  } else {
    bodyRecord = await c.req.json().catch(() => null) ?? {};
  }

  const parsed = updatePetSchema.safeParse(bodyRecord);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues.map((i) => i.message).join("; "));
  }

  const pet = await service.update(
    petId,
    { ...parsed.data, ...(profilePhotoUrl !== undefined ? { profilePhotoUrl } : {}) },
    { userId: user.id, role: user.role },
  );

  return c.json({ data: pet });
}
