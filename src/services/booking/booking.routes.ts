import { Hono } from "hono";
import { authMiddleware, requireRole } from "../../middleware/auth.middleware.ts";
import { createBookingHandler, listBookingsHandler } from "./booking.controller.ts";
import type { AppVariables } from "../../shared/types.ts";

const router = new Hono<{ Variables: AppVariables }>();

// Only TUTORs can request a home service booking.
router.post("/bookings", authMiddleware, requireRole("TUTOR"), createBookingHandler);

// TUTORs see their own bookings; VETERINARIANs see all PENDING/CONFIRMED.
router.get("/bookings", authMiddleware, listBookingsHandler);

export { router as bookingRouter };
