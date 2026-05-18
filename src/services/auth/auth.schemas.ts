import { z } from "zod";

// Shared optional profile fields used in both registration schemas
const profileFields = {
  firstName: z.string().min(1).max(100).optional(),
  lastName: z.string().min(1).max(100).optional(),
  identificationNumber: z.string().max(50).optional(),
  birthdate: z.string().date().optional(), // ISO date YYYY-MM-DD
  address: z.string().max(500).optional(),
  phone: z.string().max(20).optional(),
};

// Public self-registration — role is always TUTOR, no license required.
export const registerTutorSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(8).max(100),
  fullName: z.string().min(2).max(150),
  ...profileFields,
});

// Internal / admin registration that accepts any role.
export const registerSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(8).max(100),
  fullName: z.string().min(2).max(150),
  role: z.enum(["VETERINARIAN", "TUTOR"]),
  licenseNumber: z.string().max(50).optional(),
  ...profileFields,
});

export const loginSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(1).max(100),
  // NOTE: no `role` field — the backend derives it from the DB at login.
});

export const forgotPasswordSchema = z.object({
  // Accepts either an email address or a phone number
  emailOrPhone: z.string().min(1).max(255),
});

export const resetPasswordSchema = z.object({
  emailOrPhone: z.string().min(1).max(255),
  code: z.string().length(6, "Code must be exactly 6 digits"),
  newPassword: z.string().min(8).max(100),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(100),
  newPassword: z.string().min(8).max(100),
});

export type RegisterTutorDto = z.infer<typeof registerTutorSchema>;
export type RegisterDto = z.infer<typeof registerSchema>;
export type LoginDto = z.infer<typeof loginSchema>;
export type ForgotPasswordDto = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordDto = z.infer<typeof resetPasswordSchema>;
export type ChangePasswordDto = z.infer<typeof changePasswordSchema>;
