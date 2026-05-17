import type { Context } from "hono";
import { AuthService } from "./auth.service.ts";
import { AuthRepository } from "./auth.repository.ts";
import { loginSchema, registerSchema, registerTutorSchema } from "./auth.schemas.ts";
import { ValidationError } from "../../shared/errors.ts";

const service = new AuthService(new AuthRepository());

// Public self-registration — always creates a TUTOR account.
export async function registerTutorHandler(c: Context) {
  const body = await c.req.json().catch(() => null);
  const parsed = registerTutorSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues.map((i) => i.message).join("; "));
  }

  const result = await service.registerTutor(parsed.data);
  return c.json({ data: result }, 201);
}

// Internal / admin registration that accepts any role.
export async function registerHandler(c: Context) {
  const body = await c.req.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues.map((i) => i.message).join("; "));
  }

  const result = await service.register(parsed.data);
  return c.json({ data: result }, 201);
}

export async function loginHandler(c: Context) {
  const body = await c.req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues.map((i) => i.message).join("; "));
  }

  const result = await service.login(parsed.data);
  return c.json({ data: result });
}
