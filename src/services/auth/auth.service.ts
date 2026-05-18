import { hash, verify } from "bcrypt";
import { create, getNumericDate } from "djwt";
import type { AuthRepository } from "./auth.repository.ts";
import { GcpNotificationService } from "./gcp-notification.service.ts";
import { UnauthorizedError, ValidationError } from "../../shared/errors.ts";
import type { UserRole } from "../../shared/types.ts";
import { env } from "../../config/env.ts";

export interface RegisterTutorInput {
  email: string;
  password: string;
  fullName: string;
  firstName?: string;
  lastName?: string;
  identificationNumber?: string;
  birthdate?: string;
  address?: string;
  phone?: string;
  faceIdUrl?: string | null;
}

export interface RegisterInput extends RegisterTutorInput {
  role: UserRole;
  licenseNumber?: string;
}

export interface LoginInput {
  email: string;
  password: string;
  // NOTE: no `role` here — derived from the DB.
}

export interface AuthResult {
  token: string;
  user: {
    id: string;
    email: string;
    fullName: string;
    role: UserRole;
  };
}

function generateOtp(): string {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  // Modulo 1_000_000 gives a number in [0, 999999]; padStart ensures 6 digits
  return String(buf[0] % 1_000_000).padStart(6, "0");
}

export class AuthService {
  #signingKey: CryptoKey | null = null;
  #gcpNotifier = new GcpNotificationService();

  constructor(private repo: AuthRepository) {}

  async #getKey(): Promise<CryptoKey> {
    if (this.#signingKey) return this.#signingKey;
    this.#signingKey = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(env.JWT_SECRET),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign", "verify"],
    );
    return this.#signingKey;
  }

  async registerTutor(input: RegisterTutorInput): Promise<AuthResult> {
    const existing = await this.repo.findByEmail(input.email.toLowerCase());
    if (existing) throw new ValidationError("Email already registered");

    const passwordHash = await hash(input.password);
    const user = await this.repo.create({
      email: input.email.toLowerCase(),
      passwordHash,
      fullName: input.fullName,
      role: "TUTOR",
      licenseNumber: null,
      firstName: input.firstName ?? null,
      lastName: input.lastName ?? null,
      identificationNumber: input.identificationNumber ?? null,
      birthdate: input.birthdate ?? null,
      address: input.address ?? null,
      phone: input.phone ?? null,
      faceIdUrl: input.faceIdUrl ?? null,
    });

    return this.#issueToken(user);
  }

  async register(input: RegisterInput): Promise<AuthResult> {
    const existing = await this.repo.findByEmail(input.email.toLowerCase());
    if (existing) throw new ValidationError("Email already registered");

    if (input.role === "VETERINARIAN" && !input.licenseNumber) {
      throw new ValidationError("Veterinarians must provide a license number");
    }

    const passwordHash = await hash(input.password);
    const user = await this.repo.create({
      email: input.email.toLowerCase(),
      passwordHash,
      fullName: input.fullName,
      role: input.role,
      licenseNumber: input.licenseNumber ?? null,
      firstName: input.firstName ?? null,
      lastName: input.lastName ?? null,
      identificationNumber: input.identificationNumber ?? null,
      birthdate: input.birthdate ?? null,
      address: input.address ?? null,
      phone: input.phone ?? null,
    });

    return this.#issueToken(user);
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const user = await this.repo.findByEmail(input.email.toLowerCase());
    // Constant error path — same response for "no user" and "bad password".
    if (!user) throw new UnauthorizedError("Invalid credentials");

    const ok = await verify(input.password, user.passwordHash);
    if (!ok) throw new UnauthorizedError("Invalid credentials");

    // Role is read from the DB — never from the request payload.
    return this.#issueToken(user);
  }

  /**
   * Generates a 6-digit OTP, persists it, and dispatches it via GCP.
   * Always returns successfully to prevent user-enumeration attacks.
   */
  async forgotPassword(emailOrPhone: string): Promise<void> {
    const user = await this.repo.findByEmailOrPhone(emailOrPhone);
    if (!user) return; // Silent success — caller never learns whether the account exists

    const code = generateOtp();
    const expiresAt = new Date(Date.now() + env.OTP_EXPIRES_IN_MINUTES * 60 * 1_000);

    await this.repo.createPasswordReset(emailOrPhone, code, expiresAt);

    const channel = emailOrPhone.includes("@") ? "email" : "sms";
    await this.#gcpNotifier.dispatchOtp({
      channel,
      destination: emailOrPhone,
      code,
      recipientName: user.fullName,
    });
  }

  /**
   * Validates the OTP and replaces the user's password hash.
   * The reset record is deleted on success so codes are single-use.
   */
  async resetPassword(emailOrPhone: string, code: string, newPassword: string): Promise<void> {
    const reset = await this.repo.findValidPasswordReset(emailOrPhone, code);
    if (!reset) throw new ValidationError("Invalid or expired code");

    const user = await this.repo.findByEmailOrPhone(emailOrPhone);
    if (!user) throw new ValidationError("Invalid or expired code");

    const passwordHash = await hash(newPassword);
    await this.repo.updatePasswordHash(user.id, passwordHash);
    await this.repo.deletePasswordReset(emailOrPhone);
  }

  /**
   * Authenticated password change — verifies the current password before
   * replacing it.  Works for both TUTOR and VETERINARIAN roles.
   */
  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    const user = await this.repo.findById(userId);
    // User must exist — if not, the JWT was issued for a deleted account.
    if (!user) throw new UnauthorizedError("Account not found");

    const matches = await verify(currentPassword, user.passwordHash);
    if (!matches) throw new UnauthorizedError("Current password is incorrect");

    const passwordHash = await hash(newPassword);
    await this.repo.updatePasswordHash(userId, passwordHash);
  }

  async #issueToken(user: {
    id: string;
    email: string;
    fullName: string;
    role: UserRole;
  }): Promise<AuthResult> {
    const key = await this.#getKey();
    const token = await create(
      { alg: "HS256", typ: "JWT" },
      {
        sub: user.id,
        email: user.email,
        role: user.role, // ← signed into the token from the DB
        iat: getNumericDate(0),
        exp: getNumericDate(env.JWT_EXPIRES_IN_SECONDS),
      },
      key,
    );
    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
      },
    };
  }
}
