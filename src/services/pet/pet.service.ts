import { hash } from "bcrypt";
import { ConflictError, ForbiddenError, NotFoundError } from "../../shared/errors.ts";
import type { UserRole } from "../../shared/types.ts";
import type { AuthRepository } from "../auth/auth.repository.ts";
import type { PetRepository, UpdatePetInput } from "./pet.repository.ts";

export interface RequesterContext {
  userId: string;
  role: UserRole;
}

export interface CreatePetInput {
  name: string;
  species: "perro" | "gato";
  breed?: string;
  birthDate?: string;
  profilePhotoUrl?: string;
}

function generateTempPassword(): string {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const buf = new Uint8Array(10);
  crypto.getRandomValues(buf);
  return Array.from(buf, (b) => chars[b % chars.length]).join("");
}

export class PetService {
  constructor(private repo: PetRepository, private authRepo?: AuthRepository) {}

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
      profilePhotoUrl: input.profilePhotoUrl ?? null,
    });
  }

  async update(petId: string, input: UpdatePetInput, requester: RequesterContext) {
    if (requester.role !== "TUTOR") {
      throw new ForbiddenError("Only tutors can edit pets");
    }
    const pet = await this.repo.findById(petId);
    if (!pet) throw new NotFoundError("Pet");
    if (pet.tutorId !== requester.userId) {
      throw new ForbiddenError("You do not have access to this pet");
    }
    return await this.repo.update(petId, input);
  }

  async registerPetForTutor(input: { tutorId: string; pet: CreatePetInput }) {
    const tutor = await this.authRepo!.findById(input.tutorId);
    if (!tutor) throw new NotFoundError("Tutor");
    if (tutor.role !== "TUTOR") throw new ForbiddenError("User is not a tutor");

    const pet = await this.repo.create({
      tutorId: tutor.id,
      name: input.pet.name,
      species: input.pet.species,
      breed: input.pet.breed ?? null,
      birthDate: input.pet.birthDate ?? null,
      profilePhotoUrl: input.pet.profilePhotoUrl ?? null,
    });

    const { passwordHash: _ph, ...tutorPublic } = tutor;
    return { tutor: tutorPublic, pet };
  }

  async registerTutorWithPet(
    input: {
      tutor: {
        email: string;
        fullName: string;
        firstName?: string;
        lastName?: string;
        identificationNumber?: string;
        phone?: string;
        birthdate?: string;
        address?: string;
      };
      pet: CreatePetInput;
    },
  ) {
    const existing = await this.authRepo!.findByEmail(input.tutor.email.toLowerCase());
    if (existing) throw new ConflictError("Email already registered");

    const temporaryPassword = generateTempPassword();
    const passwordHash = await hash(temporaryPassword);

    const tutor = await this.authRepo!.create({
      email: input.tutor.email.toLowerCase(),
      passwordHash,
      fullName: input.tutor.fullName,
      role: "TUTOR",
      licenseNumber: null,
      firstName: input.tutor.firstName ?? null,
      lastName: input.tutor.lastName ?? null,
      identificationNumber: input.tutor.identificationNumber ?? null,
      birthdate: input.tutor.birthdate ?? null,
      address: input.tutor.address ?? null,
      phone: input.tutor.phone ?? null,
      faceIdUrl: null,
    });

    const pet = await this.repo.create({
      tutorId: tutor.id,
      name: input.pet.name,
      species: input.pet.species,
      breed: input.pet.breed ?? null,
      birthDate: input.pet.birthDate ?? null,
    });

    const { passwordHash: _ph, ...tutorPublic } = tutor;
    return { tutor: tutorPublic, pet, temporaryPassword };
  }
}
