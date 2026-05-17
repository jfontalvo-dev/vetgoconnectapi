import { z } from "zod";
import { SERVICE_TYPES } from "../../db/schema.ts";

export const createBookingSchema = z.object({
  petId: z.string().uuid(),
  serviceType: z.enum(SERVICE_TYPES),
  scheduledDate: z.string().datetime({ offset: true }),
  notes: z.string().max(2000).optional(),
});

export type CreateBookingDto = z.infer<typeof createBookingSchema>;
