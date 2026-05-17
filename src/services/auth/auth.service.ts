import { hash, verify } from "bcrypt";
import { create, getNumericDate } from "djwt";
import type { AuthRepository } from "./auth.repository.ts";
import { UnauthorizedError, ValidationError } from "../../shared/errors.ts";
import type { UserRole } from "../../shared/types.ts";
import { env } from "../../config/env.ts";

export interface RegisterTutorInput {
  email: string;
  password: string;
  fullName: string;
}

export interface RegisterInput {
  email: string;
  password: string;
  fullName: string;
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

export class AuthService {
  #signingKey: CryptoKey | null = null;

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
