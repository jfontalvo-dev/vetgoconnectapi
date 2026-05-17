import type { Context, Next } from "hono";
import { verify } from "djwt";
import { ForbiddenError, UnauthorizedError } from "../shared/errors.ts";
import type { AppVariables, JwtPayload, UserRole } from "../shared/types.ts";
import { env } from "../config/env.ts";

let cachedKey: CryptoKey | null = null;

async function getJwtKey(): Promise<CryptoKey> {
  if (cachedKey) return cachedKey;
  cachedKey = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(env.JWT_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
  return cachedKey;
}

/**
 * Verifies the JWT from `Authorization: Bearer <token>`, attaches the user
 * payload to the context. Throws UnauthorizedError on any failure — the
 * global error handler converts this into a 401 response.
 */
export async function authMiddleware(
  c: Context<{ Variables: AppVariables }>,
  next: Next,
) {
  const header = c.req.header("Authorization");
  if (!header || !header.startsWith("Bearer ")) {
    throw new UnauthorizedError("Missing or malformed Authorization header");
  }

  const token = header.slice(7).trim();
  if (!token) throw new UnauthorizedError("Empty token");

  let payload: JwtPayload;
  try {
    const key = await getJwtKey();
    payload = (await verify(token, key)) as JwtPayload;
  } catch {
    throw new UnauthorizedError("Invalid or expired token");
  }

  if (!payload.sub || !payload.role || !payload.email) {
    throw new UnauthorizedError("Malformed token payload");
  }

  c.set("user", {
    id: payload.sub,
    email: payload.email,
    role: payload.role,
  });

  await next();
}

/**
 * Role gating — composes after authMiddleware.
 *
 * Usage:
 *   app.post("/vaccines", authMiddleware, requireRole("VETERINARIAN"), handler);
 *   app.get("/x", authMiddleware, requireRole("VETERINARIAN", "TUTOR"), handler);
 */
export function requireRole(...allowedRoles: UserRole[]) {
  return async (
    c: Context<{ Variables: AppVariables }>,
    next: Next,
  ) => {
    const user = c.get("user");
    if (!user) throw new UnauthorizedError("Authentication required");

    if (!allowedRoles.includes(user.role)) {
      throw new ForbiddenError(
        `This action requires one of: ${allowedRoles.join(", ")}`,
      );
    }

    await next();
  };
}
