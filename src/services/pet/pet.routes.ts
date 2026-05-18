import { Hono } from "hono";
import { authMiddleware, requireRole } from "../../middleware/auth.middleware.ts";
import {
  createPetHandler,
  getPetHandler,
  listPetsHandler,
  registerPetForTutorHandler,
  registerTutorWithPetHandler,
  updatePetHandler,
} from "./pet.controller.ts";
import type { AppVariables } from "../../shared/types.ts";

const router = new Hono<{ Variables: AppVariables }>();

router.get("/pets", authMiddleware, listPetsHandler);
router.get("/pets/:id", authMiddleware, getPetHandler);
router.post("/pets", authMiddleware, requireRole("TUTOR"), createPetHandler);
router.post(
  "/pets/register-for-tutor",
  authMiddleware,
  requireRole("VETERINARIAN"),
  registerPetForTutorHandler,
);
router.post(
  "/pets/register-with-tutor",
  authMiddleware,
  requireRole("VETERINARIAN"),
  registerTutorWithPetHandler,
);
router.put("/pets/:petId", authMiddleware, requireRole("TUTOR"), updatePetHandler);

export { router as petRouter };
