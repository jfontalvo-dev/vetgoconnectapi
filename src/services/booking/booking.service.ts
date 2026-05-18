import type { BookingRepository } from "./booking.repository.ts";
import type { PetRepository } from "../pet/pet.repository.ts";
import { ForbiddenError, NotFoundError } from "../../shared/errors.ts";
import type { CreateBookingDto } from "./booking.schemas.ts";

interface Requester {
  userId: string;
  role: string;
}

export class BookingService {
  constructor(
    private repo: BookingRepository,
    private petRepo: PetRepository,
  ) {}

  async create(input: CreateBookingDto, requester: Requester) {
    const pet = await this.petRepo.findById(input.petId);
    if (!pet) throw new NotFoundError("Pet");
    if (pet.tutorId !== requester.userId) throw new ForbiddenError();

    return this.repo.create({
      tutorId: requester.userId,
      petId: input.petId,
      serviceType: input.serviceType,
      scheduledDate: new Date(input.scheduledDate),
      notes: input.notes ?? null,
    });
  }

  list(requester: Requester) {
    if (requester.role === "TUTOR") {
      return this.repo.findByTutor(requester.userId);
    }
    // VETERINARIAN sees all PENDING/CONFIRMED bookings to manage their schedule.
    return this.repo.findAllActive();
  }

  async updateStatus(
    bookingId: string,
    status: "PENDING" | "CONFIRMED" | "COMPLETED",
    requester: Requester,
  ) {
    if (requester.role !== "VETERINARIAN") throw new ForbiddenError();

    const booking = await this.repo.findById(bookingId);
    if (!booking) throw new NotFoundError("Booking");

    const updated = await this.repo.updateStatus(bookingId, status);
    if (!updated) throw new NotFoundError("Booking");
    return updated;
  }
}
