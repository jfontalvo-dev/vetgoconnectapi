import type { Context } from "hono";
import { BookingService } from "./booking.service.ts";
import { BookingRepository } from "./booking.repository.ts";
import { PetRepository } from "../pet/pet.repository.ts";
import { createBookingSchema, updateBookingStatusSchema } from "./booking.schemas.ts";
import { ValidationError } from "../../shared/errors.ts";
import { created, ok } from "../../shared/http.ts";
import type { AppVariables } from "../../shared/types.ts";

const service = new BookingService(new BookingRepository(), new PetRepository());

export async function createBookingHandler(c: Context<{ Variables: AppVariables }>) {
  const body = await c.req.json().catch(() => null);
  const parsed = createBookingSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues.map((i) => i.message).join("; "));
  }

  const user = c.get("user");
  const booking = await service.create(parsed.data, { userId: user.id, role: user.role });
  return created(c, booking);
}

export async function listBookingsHandler(c: Context<{ Variables: AppVariables }>) {
  const user = c.get("user");
  const bookings = await service.list({ userId: user.id, role: user.role });
  return ok(c, bookings);
}

export async function updateBookingStatusHandler(c: Context<{ Variables: AppVariables }>) {
  const bookingId = c.req.param("bookingId");
  const user = c.get("user");
  const body = await c.req.json().catch(() => null);

  const parsed = updateBookingStatusSchema.safeParse(body);
  if (!parsed.success) {
    throw new ValidationError(parsed.error.issues.map((i) => i.message).join("; "));
  }

  const updated = await service.updateStatus(
    bookingId,
    parsed.data.status,
    { userId: user.id, role: user.role },
  );
  return ok(c, updated);
}
