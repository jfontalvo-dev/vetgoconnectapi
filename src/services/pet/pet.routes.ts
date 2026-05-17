import { Hono } from "hono";
import { authMiddleware, requireRole } from "../../middleware/auth.middleware.ts";
import {
  createPetHandler,
  getPetHandler,
  listPetsHandler,
} from "./pet.controller.ts";
import type { AppVariables } from "../../shared/types.ts";

const router = new Hono<{ Variables: AppVariables }>();

router.get("/pets", authMiddleware, listPetsHandler);
router.get("/pets/:id", authMiddleware, getPetHandler);
router.post("/pets", authMiddleware, requireRole("TUTOR"), createPetHandler);

export { router as petRouter };
