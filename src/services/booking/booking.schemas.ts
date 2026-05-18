import { z } from "zod";
import { SERVICE_TYPES } from "../../db/schema.ts";

export const createBookingSchema = z.object({
  petId: z.string().uuid(),
  serviceType: z.enum(SERVICE_TYPES),
  scheduledDate: z.string().datetime({ offset: true }),
  notes: z.string().max(2000).optional(),
});

export const updateBookingStatusSchema = z.object({
  status: z.enum(["PENDING", "CONFIRMED", "COMPLETED"]),
});

export type CreateBookingDto = z.infer<typeof createBookingSchema>;
export type UpdateBookingStatusDto = z.infer<typeof updateBookingStatusSchema>;
