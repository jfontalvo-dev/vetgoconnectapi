import { Hono } from "hono";
import { verifyPetCardHandler } from "./verify.controller.ts";

const router = new Hono();

// Public endpoint — deliberately no authMiddleware.
// The QR code on the frontend points to GET /api/verify/card/:petId
router.get("/verify/card/:petId", verifyPetCardHandler);

export { router as verifyRouter };
