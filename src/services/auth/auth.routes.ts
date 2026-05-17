import { Hono } from "hono";
import { loginHandler, registerTutorHandler } from "./auth.controller.ts";

const router = new Hono();

router.post("/register", registerTutorHandler);
router.post("/login", loginHandler);

export { router as authRouter };
