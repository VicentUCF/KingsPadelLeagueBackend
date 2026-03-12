import {
  UserNotFoundError,
} from "../../domain/errors/userErrors";
import type { IUserRepository } from "../../infrastructure/repositories/userRepository";
import type { User } from "../../domain/user";

export type DeactivateUserInput = {
  targetUserId: string;
  deactivatedByUserId: string;
};

export async function deactivateUser(
  userRepo: IUserRepository,
  input: DeactivateUserInput
): Promise<User> {
  // Rule 1: acting admin must exist
  const admin = await userRepo.findById(input.deactivatedByUserId);
  if (admin === null) throw new UserNotFoundError(input.deactivatedByUserId);

  // Rule 2: target user must exist
  const target = await userRepo.findById(input.targetUserId);
  if (target === null) throw new UserNotFoundError(input.targetUserId);

  return userRepo.setActive(input.targetUserId, false);
}
