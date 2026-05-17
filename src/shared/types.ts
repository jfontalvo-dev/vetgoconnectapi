export type UserRole = "VETERINARIAN" | "TUTOR";

export interface JwtPayload {
  sub: string; // user id
  email: string;
  role: UserRole;
  iat: number;
  exp: number;
  [key: string]: unknown;
}

/** Hono context variables — strongly typed. */
export interface AppVariables {
  user: {
    id: string;
    email: string;
    role: UserRole;
  };
}
