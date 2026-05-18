import type { Context } from "hono";
import { UserService } from "./user.service.ts";
import { UserRepository } from "./user.repository.ts";
import { updateProfileSchema } from "./user.schemas.ts";
import { ValidationError } from "../../shared/errors.ts";
import { ok } from "../../shared/http.ts";
import type { AppVariables } from "../../shared/types.ts";
import { storageService } from "../storage/storage.service.ts";

const repo = new UserRepository();
const service = new UserService(repo);

// GET /api/users/tutors/search?q=
export async function searchTutorsHandler(c: Context<{ Variables: AppVariables }>) {
  const q = (c.req.query("q") ?? "").trim();
  if (q.length < 2) {
    throw new ValidationError("Query must be at least 2 characters");
  }
  const tutors = await repo.searchTutors(q);
  return ok(c, tutors);
}

// PUT /api/users/profile
// Accepts multipart/form-data (with optional faceId file) or JSON.
export async function updateProfileHandler(c: Context<{ Variables: AppVariables }>) {
  const user = c.get("user");
  const ct = c.req.header("content-type") ?? "";

  let bodyRecord: Record<string, unknown>;
  let faceIdUrl: string | undefined;

  if (ct.includes("multipart/form-data")) {
    const form = await c.req.formData();
    bodyRecord = {};
    for (const [key, value] of form.entries()) {
      if (typeof value === "string") bodyRecord[key] = value;
    }

    const faceIdFile = form.get("faceId");
    if (faceIdFile instanceof File && faceIdFile.size > 0) {
      faceIdUrl = await storageService.uploadFile(faceIdFile, "face-ids");
    }
  } else {
    bodyRecord = await c.req.json().catch(() => null) ?? {};
  }

  const parsed = updateProfileSchema.safeParse(bodyRecord);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues.map((i) => i.message).join("; "));
  }

  const updated = await service.updateProfile(user.id, user.role, {
    ...parsed.data,
    ...(faceIdUrl !== undefined ? { faceIdUrl } : {}),
  });

  return ok(c, updated);
}
