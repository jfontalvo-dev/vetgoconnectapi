import { z } from "zod";

export const createConsultationSchema = z.object({
  consultationDate: z
    .string()
    .datetime({ message: "Expected ISO-8601 datetime" })
    .transform((s) => new Date(s)),
  diagnosis: z.string().min(3).max(5000),
  procedures: z.string().max(5000).optional(),
  notes: z.string().max(5000).optional(),
});

export type CreateConsultationDto = z.infer<typeof createConsultationSchema>;
