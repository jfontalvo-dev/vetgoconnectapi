import { z } from "zod";

export const createPetSchema = z.object({
  name: z.string().min(1).max(100),
  species: z.enum(["DOG", "CAT"]),
  breed: z.string().max(100).optional(),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD").optional(),
});

export type CreatePetDto = z.infer<typeof createPetSchema>;
