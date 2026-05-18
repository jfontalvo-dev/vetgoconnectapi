import { Hono } from "hono";
import {
  changePasswordHandler,
  forgotPasswordHandler,
  loginHandler,
  registerTutorHandler,
  resetPasswordHandler,
} from "./auth.controller.ts";
import { authMiddleware } from "../../middleware/auth.middleware.ts";
import type { AppVariables } from "../../shared/types.ts";

const router = new Hono<{ Variables: AppVariables }>();

// Public endpoints
router.post("/register", registerTutorHandler);
router.post("/login", loginHandler);
router.post("/forgot-password", forgotPasswordHandler);
router.post("/reset-password", resetPasswordHandler);

// Authenticated endpoint — any role can change their own password
router.post("/change-password", authMiddleware, changePasswordHandler);

export { router as authRouter };
