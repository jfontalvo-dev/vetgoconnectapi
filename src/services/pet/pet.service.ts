import { ForbiddenError, NotFoundError } from "../../shared/errors.ts";
import type { UserRole } from "../../shared/types.ts";
import type { PetRepository } from "./pet.repository.ts";

export interface RequesterContext {
  userId: string;
  role: UserRole;
}

export interface CreatePetInput {
  name: string;
  species: "DOG" | "CAT";
  breed?: string;
  birthDate?: string;
}

export class PetService {
  constructor(private repo: PetRepository) {}

  async list(requester: RequesterContext) {
    if (requester.role === "VETERINARIAN") return await this.repo.findAll();
    return await this.repo.findByTutor(requester.userId);
  }

  async getById(petId: string, requester: RequesterContext) {
    const pet = await this.repo.findById(petId);
    if (!pet) throw new NotFoundError("Pet");
    if (requester.role === "TUTOR" && pet.tutorId !== requester.userId) {
      throw new ForbiddenError("You do not have access to this pet");
    }
    return pet;
  }

  async create(input: CreatePetInput, requester: RequesterContext) {
    if (requester.role !== "TUTOR") {
      throw new ForbiddenError("Only tutors can register pets");
    }
    return await this.repo.create({
      tutorId: requester.userId,
      name: input.name,
      species: input.species,
      breed: input.breed ?? null,
      birthDate: input.birthDate ?? null,
    });
  }
}
