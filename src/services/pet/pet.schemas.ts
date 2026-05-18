import { z } from "zod";

export const registerPetForTutorSchema = z.object({
  tutorId: z.string().uuid(),
  pet: z.object({
    name: z.string().min(1).max(100),
    species: z.enum(["perro", "gato"]),
    breed: z.string().max(100).optional(),
    birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD").optional(),
  }),
});

export type RegisterPetForTutorDto = z.infer<typeof registerPetForTutorSchema>;

export const registerTutorWithPetSchema = z.object({
  tutor: z.object({
    email: z.string().email(),
    fullName: z.string().min(1).max(150),
    firstName: z.string().max(100).optional(),
    lastName: z.string().max(100).optional(),
    identificationNumber: z.string().max(50).optional(),
    phone: z.string().max(20).optional(),
    birthdate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD").optional(),
    address: z.string().optional(),
  }),
  pet: z.object({
    name: z.string().min(1).max(100),
    species: z.enum(["perro", "gato"]),
    breed: z.string().max(100).optional(),
    birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD").optional(),
  }),
});

export type RegisterTutorWithPetDto = z.infer<typeof registerTutorWithPetSchema>;

export const createPetSchema = z.object({
  name: z.string().min(1).max(100),
  species: z.enum(["perro", "gato"]),
  breed: z.string().max(100).optional(),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD").optional(),
});

export const updatePetSchema = z
  .object({
    name: z.string().min(1).max(100).optional(),
    species: z.enum(["perro", "gato"]).optional(),
    breed: z.string().max(100).nullable().optional(),
    birthDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD")
      .nullable()
      .optional(),
  })
  .refine((d) => Object.keys(d).length > 0, {
    message: "At least one field must be provided",
  });

export type CreatePetDto = z.infer<typeof createPetSchema>;
export type UpdatePetDto = z.infer<typeof updatePetSchema>;
