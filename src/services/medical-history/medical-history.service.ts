import { ForbiddenError, NotFoundError } from "../../shared/errors.ts";
import type { UserRole } from "../../shared/types.ts";
import type { MedicalHistoryRepository } from "./medical-history.repository.ts";

export interface RequesterContext {
  userId: string;
  role: UserRole;
}

export interface CreateConsultationInput {
  petId: string;
  consultationDate: Date;
  diagnosis: string;
  procedures?: string;
  notes?: string;
}

export class MedicalHistoryService {
  constructor(private repo: MedicalHistoryRepository) {}

  /**
   * Retrieves the full consultation history for a pet.
   *
   * Access rules:
   *  - VETERINARIAN: global read access.
   *  - TUTOR: must own the pet, otherwise ForbiddenError.
   *
   * Returns: `{ pet, history }`. Pet is included so the frontend can render
   * a header without a second API call.
   */
  async getPetHistory(petId: string, requester: RequesterContext) {
    const pet = await this.repo.findPetById(petId);
    if (!pet) throw new NotFoundError("Pet");

    if (requester.role === "TUTOR" && pet.tutorId !== requester.userId) {
      throw new ForbiddenError("You do not have access to this pet's history");
    }

    const history = await this.repo.findConsultationsByPet(petId);
    return { pet, history };
  }

  /**
   * Registers a new consultation. Only veterinarians may write.
   *
   * Defense in depth: the role middleware already gates this route, but we
   * re-check here so the service stays safe even if called directly (e.g.
   * by another service or in a unit-test harness without the HTTP layer).
   */
  async createConsultation(
    input: CreateConsultationInput,
    requester: RequesterContext,
  ) {
    if (requester.role !== "VETERINARIAN") {
      throw new ForbiddenError("Only veterinarians can register consultations");
    }

    const pet = await this.repo.findPetById(input.petId);
    if (!pet) throw new NotFoundError("Pet");

    return await this.repo.createConsultation({
      petId: input.petId,
      veterinarianId: requester.userId,
      consultationDate: input.consultationDate,
      diagnosis: input.diagnosis,
      procedures: input.procedures,
      notes: input.notes,
    });
  }
}
