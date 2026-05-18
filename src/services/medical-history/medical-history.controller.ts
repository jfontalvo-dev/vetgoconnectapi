import type { Context } from "hono";
import { MedicalHistoryService } from "./medical-history.service.ts";
import { MedicalHistoryRepository } from "./medical-history.repository.ts";
import { createConsultationSchema } from "./medical-history.schemas.ts";
import { ValidationError } from "../../shared/errors.ts";
import type { AppVariables } from "../../shared/types.ts";
import { storageService } from "../storage/storage.service.ts";

const service = new MedicalHistoryService(new MedicalHistoryRepository());

export async function getHistoryHandler(c: Context<{ Variables: AppVariables }>) {
  const petId = c.req.param("petId");
  const user = c.get("user");

  const result = await service.getPetHistory(petId, {
    userId: user.id,
    role: user.role,
  });

  return c.json({ data: result });
}

// POST /api/pets/:petId/consultations
//
// Accepts both application/json and multipart/form-data.
//
// When multipart:
//   - Text fields: consultationDate, diagnosis, procedures?, notes?
//   - JSON-string fields: servicesRendered (e.g. '["Baño","Vacunación"]'),
//                         nextRecommendedServices (same format)
//   - File fields: proofPhotos (multiple — each uploaded to GCS)
//
// When JSON:
//   - All fields as usual; proofPhotosUrls may be pre-supplied as an array
//     of already-uploaded GCS URLs.
export async function createConsultationHandler(
  c: Context<{ Variables: AppVariables }>,
) {
  const petId = c.req.param("petId");
  const user = c.get("user");
  const ct = c.req.header("content-type") ?? "";

  let bodyRecord: Record<string, unknown>;
  let proofPhotosUrls: string[] = [];

  if (ct.includes("multipart/form-data")) {
    const form = await c.req.formData();
    bodyRecord = {};

    for (const [key, value] of form.entries()) {
      if (typeof value === "string") {
        // Try to parse JSON array fields inline
        if (key === "servicesRendered" || key === "nextRecommendedServices") {
          try {
            bodyRecord[key] = JSON.parse(value);
          } catch {
            bodyRecord[key] = value; // let Zod surface the type error
          }
        } else {
          bodyRecord[key] = value;
        }
      }
    }

    // Upload every proof photo file concurrently
    const photoFiles = form.getAll("proofPhotos").filter(
      (f): f is File => f instanceof File && f.size > 0,
    );
    if (photoFiles.length > 0) {
      proofPhotosUrls = await Promise.all(
        photoFiles.map((f) => storageService.uploadFile(f, "consultation-proofs")),
      );
    }
  } else {
    const json = await c.req.json().catch(() => null) ?? {};
    // Allow the caller to pass pre-uploaded URLs directly in JSON mode
    if (Array.isArray(json.proofPhotosUrls)) {
      proofPhotosUrls = json.proofPhotosUrls as string[];
      delete json.proofPhotosUrls;
    }
    bodyRecord = json;
  }

  const parsed = createConsultationSchema.safeParse(bodyRecord);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues.map((i) => i.message).join("; "));
  }

  const consultation = await service.createConsultation(
    {
      petId,
      ...parsed.data,
      proofPhotosUrls: proofPhotosUrls.length > 0 ? proofPhotosUrls : undefined,
    },
    { userId: user.id, role: user.role },
  );

  return c.json({ data: consultation }, 201);
}
