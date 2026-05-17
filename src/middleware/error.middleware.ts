import type { Context } from "hono";
import type { StatusCode } from "hono/utils/http-status";
import { AppError } from "../shared/errors.ts";

/**
 * Global error handler. Converts AppError instances into structured JSON
 * responses; logs unexpected errors and returns a generic 500.
 */
export function errorHandler(err: Error, c: Context) {
  if (err instanceof AppError) {
    return c.json(
      { error: { code: err.code, message: err.message } },
      err.status as StatusCode,
    );
  }

  console.error("[UNHANDLED]", err);
  return c.json(
    { error: { code: "INTERNAL_ERROR", message: "Internal server error" } },
    500,
  );
}
