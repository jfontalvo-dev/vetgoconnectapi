import type { Context } from "hono";
import { AuthService } from "./auth.service.ts";
import { AuthRepository } from "./auth.repository.ts";
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  registerTutorSchema,
  resetPasswordSchema,
} from "./auth.schemas.ts";
import { ValidationError } from "../../shared/errors.ts";
import { ok } from "../../shared/http.ts";
import type { AppVariables } from "../../shared/types.ts";
import { storageService } from "../storage/storage.service.ts";

const service = new AuthService(new AuthRepository());

/**
 * Extracts text fields from a FormData instance into a plain record.
 * File entries (Blob/File) are deliberately excluded so the record can be
 * passed straight to a Zod string-field schema.
 */
function formDataToRecord(form: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of form.entries()) {
    if (typeof value === "string") out[key] = value;
  }
  return out;
}

// ─── Public self-registration — always creates a TUTOR account ───────────────
// Accepts both application/json and multipart/form-data.
// When multipart, the optional field `faceId` (File) is uploaded to GCS.
// Alternatively, a JSON body may include `faceIdBase64` + `faceIdMimeType`.
export async function registerTutorHandler(c: Context) {
  const ct = c.req.header("content-type") ?? "";

  let bodyRecord: Record<string, unknown>;
  let faceIdUrl: string | null = null;

  if (ct.includes("multipart/form-data")) {
    const form = await c.req.formData();
    bodyRecord = formDataToRecord(form);

    const faceIdFile = form.get("faceId");
    if (faceIdFile instanceof File && faceIdFile.size > 0) {
      faceIdUrl = await storageService.uploadFile(faceIdFile, "face-ids");
    }
  } else {
    bodyRecord = await c.req.json().catch(() => null) ?? {};

    // Optional base64 path for clients that cannot send multipart
    const b64 = bodyRecord.faceIdBase64;
    const mime = (bodyRecord.faceIdMimeType as string | undefined) ?? "image/jpeg";
    if (typeof b64 === "string" && b64.length > 0) {
      faceIdUrl = await storageService.uploadBase64(b64, mime, "face.jpg", "face-ids");
    }

    // Remove helper fields before Zod validation
    delete bodyRecord.faceIdBase64;
    delete bodyRecord.faceIdMimeType;
  }

  const parsed = registerTutorSchema.safeParse(bodyRecord);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues.map((i) => i.message).join("; "));
  }

  const result = await service.registerTutor({ ...parsed.data, faceIdUrl });
  return c.json({ data: result }, 201);
}

// ─── Internal / admin registration — accepts any role ────────────────────────
export async function registerHandler(c: Context) {
  const body = await c.req.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues.map((i) => i.message).join("; "));
  }
  const result = await service.register(parsed.data);
  return c.json({ data: result }, 201);
}

export async function loginHandler(c: Context) {
  const body = await c.req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues.map((i) => i.message).join("; "));
  }
  const result = await service.login(parsed.data);
  return c.json({ data: result });
}

export async function forgotPasswordHandler(c: Context) {
  const body = await c.req.json().catch(() => null);
  const parsed = forgotPasswordSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues.map((i) => i.message).join("; "));
  }
  await service.forgotPassword(parsed.data.emailOrPhone);
  return ok(c, { message: "If the account exists, a recovery code has been sent." });
}

export async function resetPasswordHandler(c: Context) {
  const body = await c.req.json().catch(() => null);
  const parsed = resetPasswordSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues.map((i) => i.message).join("; "));
  }
  await service.resetPassword(
    parsed.data.emailOrPhone,
    parsed.data.code,
    parsed.data.newPassword,
  );
  return ok(c, { message: "Password updated successfully." });
}

export async function changePasswordHandler(c: Context<{ Variables: AppVariables }>) {
  const user = c.get("user");
  const body = await c.req.json().catch(() => null);
  const parsed = changePasswordSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues.map((i) => i.message).join("; "));
  }
  await service.changePassword(user.id, parsed.data.currentPassword, parsed.data.newPassword);
  return ok(c, { message: "Password changed successfully." });
}
