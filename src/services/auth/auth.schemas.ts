import { z } from "zod";

// Public self-registration — role is always TUTOR, no license required.
export const registerTutorSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(8).max(100),
  fullName: z.string().min(2).max(150),
});

// Internal / admin registration that accepts any role.
export const registerSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(8).max(100),
  fullName: z.string().min(2).max(150),
  role: z.enum(["VETERINARIAN", "TUTOR"]),
  licenseNumber: z.string().max(50).optional(),
});

export const loginSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(1).max(100),
  // NOTE: no `role` field — the backend derives it from the DB at login.
});

export type RegisterTutorDto = z.infer<typeof registerTutorSchema>;
export type RegisterDto = z.infer<typeof registerSchema>;
export type LoginDto = z.infer<typeof loginSchema>;
