import { Hono } from "hono";
import { authMiddleware, requireRole } from "../../middleware/auth.middleware.ts";
import { searchTutorsHandler, updateProfileHandler } from "./user.controller.ts";
import type { AppVariables } from "../../shared/types.ts";

const router = new Hono<{ Variables: AppVariables }>();

router.get("/users/tutors/search", authMiddleware, requireRole("VETERINARIAN"), searchTutorsHandler);
router.put("/users/profile", authMiddleware, updateProfileHandler);

export { router as userRouter };
