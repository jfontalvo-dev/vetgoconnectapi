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
  servicesRendered?: string[];
  nextRecommendedServices?: string[];
  proofPhotosUrls?: string[];
}

export class MedicalHistoryService {
  constructor(private repo: MedicalHistoryRepository) {}

  /**
   * Returns the full consultation history for a pet.
   * VETs have global read access; TUTORs must own the pet.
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
   * Creates a new consultation record. Only veterinarians may write.
   * The proofPhotosUrls array comes from files already uploaded to GCS
   * by the controller layer.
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
      servicesRendered: input.servicesRendered,
      nextRecommendedServices: input.nextRecommendedServices,
      proofPhotosUrls: input.proofPhotosUrls,
    });
  }
}
