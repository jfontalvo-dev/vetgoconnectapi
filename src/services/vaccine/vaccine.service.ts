import { ForbiddenError, NotFoundError } from "../../shared/errors.ts";
import type { UserRole } from "../../shared/types.ts";
import type { VaccineRepository } from "./vaccine.repository.ts";

export interface RequesterContext {
  userId: string;
  role: UserRole;
}

export interface CreateVaccineInput {
  petId: string;
  vaccineName: string;
  applicationDate: string;
  nextDoseDate?: string;
  notes?: string;
}

export interface UpdateVaccineInput {
  vaccineName?: string;
  applicationDate?: string;
  nextDoseDate?: string | null;
  notes?: string | null;
}

export class VaccineService {
  constructor(private repo: VaccineRepository) {}

  /** TUTOR (read-only): must own the pet. VETERINARIAN: global read. */
  async listByPet(petId: string, requester: RequesterContext) {
    const pet = await this.repo.findPetById(petId);
    if (!pet) throw new NotFoundError("Pet");

    if (requester.role === "TUTOR" && pet.tutorId !== requester.userId) {
      throw new ForbiddenError("You do not have access to this pet's vaccines");
    }
    return await this.repo.findByPet(petId);
  }

  /** Only VETERINARIAN. Defense in depth — role middleware also blocks. */
  async create(input: CreateVaccineInput, requester: RequesterContext) {
    if (requester.role !== "VETERINARIAN") {
      throw new ForbiddenError("Only veterinarians can register vaccines");
    }

    const pet = await this.repo.findPetById(input.petId);
    if (!pet) throw new NotFoundError("Pet");

    return await this.repo.create({
      petId: input.petId,
      veterinarianId: requester.userId,
      vaccineName: input.vaccineName,
      applicationDate: input.applicationDate,
      nextDoseDate: input.nextDoseDate,
      notes: input.notes,
    });
  }

  async update(id: string, patch: UpdateVaccineInput, requester: RequesterContext) {
    if (requester.role !== "VETERINARIAN") {
      throw new ForbiddenError("Only veterinarians can modify vaccines");
    }

    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundError("Vaccine");

    const updated = await this.repo.update(id, patch);
    if (!updated) throw new NotFoundError("Vaccine");
    return updated;
  }

  async delete(id: string, requester: RequesterContext) {
    if (requester.role !== "VETERINARIAN") {
      throw new ForbiddenError("Only veterinarians can delete vaccines");
    }

    const deleted = await this.repo.delete(id);
    if (!deleted) throw new NotFoundError("Vaccine");
    return deleted;
  }
}
