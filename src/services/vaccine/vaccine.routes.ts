import { Hono } from "hono";
import { authMiddleware, requireRole } from "../../middleware/auth.middleware.ts";
import {
  createVaccineHandler,
  deleteVaccineHandler,
  getVaccinesHandler,
  updateVaccineHandler,
} from "./vaccine.controller.ts";
import type { AppVariables } from "../../shared/types.ts";

const router = new Hono<{ Variables: AppVariables }>();

// Read — both roles. The service enforces tutor ownership.
router.get("/pets/:petId/vaccines", authMiddleware, getVaccinesHandler);

// Write — VETERINARIAN only.
router.post(
  "/pets/:petId/vaccines",
  authMiddleware,
  requireRole("VETERINARIAN"),
  createVaccineHandler,
);
router.put(
  "/vaccines/:id",
  authMiddleware,
  requireRole("VETERINARIAN"),
  updateVaccineHandler,
);
router.delete(
  "/vaccines/:id",
  authMiddleware,
  requireRole("VETERINARIAN"),
  deleteVaccineHandler,
);

export { router as vaccineRouter };
