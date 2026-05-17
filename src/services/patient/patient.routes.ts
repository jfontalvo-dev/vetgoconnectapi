import { Hono } from "hono";
import { authMiddleware } from "../../middleware/auth.middleware.ts";
import { getPetServicesHandler, listPatientsHandler } from "./patient.controller.ts";

const router = new Hono();

router.use("*", authMiddleware);

// GET /api/patients?petName=Rex&tutorName=Juan
router.get("/patients", listPatientsHandler);

// GET /api/patients/:petId/services
router.get("/patients/:petId/services", getPetServicesHandler);

export { router as patientRouter };
