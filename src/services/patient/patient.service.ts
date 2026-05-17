import { ForbiddenError, NotFoundError } from "../../shared/errors.ts";
import type { UserRole } from "../../shared/types.ts";
import type { PatientFilter, PatientRepository } from "./patient.repository.ts";

export class PatientService {
  constructor(private repo: PatientRepository) {}

  async listPatients(role: UserRole, filters: PatientFilter) {
    if (role !== "VETERINARIAN") throw new ForbiddenError();
    return this.repo.findPatients(filters);
  }

  async getPetServices(role: UserRole, petId: string) {
    if (role !== "VETERINARIAN") throw new ForbiddenError();

    const pet = await this.repo.findPetById(petId);
    if (!pet) throw new NotFoundError("Pet");

    const [vaccineHistory, consultationHistory] = await Promise.all([
      this.repo.findPetVaccines(petId),
      this.repo.findPetConsultations(petId),
    ]);

    return { pet, vaccines: vaccineHistory, consultations: consultationHistory };
  }
}
