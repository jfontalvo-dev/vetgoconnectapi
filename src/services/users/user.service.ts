import type { UserRole } from "../../shared/types.ts";
import type { UpdateProfileInput, UserRepository } from "./user.repository.ts";

export class UserService {
  constructor(private repo: UserRepository) {}

  async updateProfile(
    userId: string,
    _role: UserRole,
    input: UpdateProfileInput,
  ) {
    const updated = await this.repo.updateProfile(userId, input);

    // Never expose the password hash
    const { passwordHash: _pw, ...safe } = updated;
    return safe;
  }
}
