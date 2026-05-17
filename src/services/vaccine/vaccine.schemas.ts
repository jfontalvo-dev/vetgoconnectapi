import { z } from "zod";

const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD");

export const createVaccineSchema = z.object({
  vaccineName: z.string().min(1).max(150),
  applicationDate: dateString,
  nextDoseDate: dateString.optional(),
  notes: z.string().max(5000).optional(),
});

export const updateVaccineSchema = z.object({
  vaccineName: z.string().min(1).max(150).optional(),
  applicationDate: dateString.optional(),
  nextDoseDate: dateString.optional().nullable(),
  notes: z.string().max(5000).optional().nullable(),
});

export type CreateVaccineDto = z.infer<typeof createVaccineSchema>;
export type UpdateVaccineDto = z.infer<typeof updateVaccineSchema>;
