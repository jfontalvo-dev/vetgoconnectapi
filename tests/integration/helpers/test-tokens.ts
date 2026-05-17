import { create, getNumericDate } from "djwt";
import type { UserRole } from "../../../src/shared/types.ts";

/** Must match the JWT_SECRET set in the integration test files. */
const TEST_SECRET = "test-secret-key-for-integration-min-32-chars-long";

export async function signTestToken(payload: {
  userId: string;
  email: string;
  role: UserRole;
}): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(Deno.env.get("JWT_SECRET") ?? TEST_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );

  return await create(
    { alg: "HS256", typ: "JWT" },
    {
      sub: payload.userId,
      email: payload.email,
      role: payload.role,
      iat: getNumericDate(0),
      exp: getNumericDate(60 * 60),
    },
    key,
  );
}

export { TEST_SECRET };
