import { Hono } from "hono";
import { authMiddleware, requireRole } from "../../middleware/auth.middleware.ts";
import {
  createConsultationHandler,
  getHistoryHandler,
} from "./medical-history.controller.ts";
import type { AppVariables } from "../../shared/types.ts";

const router = new Hono<{ Variables: AppVariables }>();

// Both roles can read — the service enforces tutor ownership.
router.get("/pets/:petId/history", authMiddleware, getHistoryHandler);

// Only veterinarians can write.
router.post(
  "/pets/:petId/consultations",
  authMiddleware,
  requireRole("VETERINARIAN"),
  createConsultationHandler,
);

export { router as medicalHistoryRouter };
