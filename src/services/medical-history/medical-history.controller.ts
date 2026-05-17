import type { Context } from "hono";
import { MedicalHistoryService } from "./medical-history.service.ts";
import { MedicalHistoryRepository } from "./medical-history.repository.ts";
import { createConsultationSchema } from "./medical-history.schemas.ts";
import { ValidationError } from "../../shared/errors.ts";
import type { AppVariables } from "../../shared/types.ts";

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

export async function createConsultationHandler(
  c: Context<{ Variables: AppVariables }>,
) {
  const petId = c.req.param("petId");
  const user = c.get("user");
  const body = await c.req.json().catch(() => null);

  const parsed = createConsultationSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues.map((i) => i.message).join("; "));
  }

  const consultation = await service.createConsultation(
    { petId, ...parsed.data },
    { userId: user.id, role: user.role },
  );

  return c.json({ data: consultation }, 201);
}
