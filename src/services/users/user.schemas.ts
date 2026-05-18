import { z } from "zod";

export const updateProfileSchema = z
  .object({
    fullName: z.string().min(2).max(150).optional(),
    firstName: z.string().min(1).max(100).optional(),
    lastName: z.string().min(1).max(100).optional(),
    birthdate: z.string().date().optional(),
    address: z.string().max(500).optional(),
    phone: z.string().max(20).optional(),
  })
  .refine((d) => Object.keys(d).length > 0, {
    message: "At least one field must be provided",
  });

export type UpdateProfileDto = z.infer<typeof updateProfileSchema>;
