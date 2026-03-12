import type { GlobalRole } from "../../domain/user";
import {
  UserNotFoundError,
  UserRoleAlreadyAssignedError,
} from "../../domain/errors/userErrors";
import type { IUserRepository } from "../../infrastructure/repositories/userRepository";
import type { User } from "../../domain/user";

export type AssignGlobalRoleInput = {
  targetUserId: string;
  role: GlobalRole;
  assignedByUserId: string;
};

export async function assignGlobalRole(
  userRepo: IUserRepository,
  input: AssignGlobalRoleInput
): Promise<User> {
  // Rule 1: acting admin must exist
  const admin = await userRepo.findById(input.assignedByUserId);
  if (admin === null) throw new UserNotFoundError(input.assignedByUserId);

  // Rule 2: target user must exist
  const target = await userRepo.findById(input.targetUserId);
  if (target === null) throw new UserNotFoundError(input.targetUserId);

  // Rule 3: role must not already be assigned
  if (target.globalRoles.includes(input.role)) {
    throw new UserRoleAlreadyAssignedError(input.targetUserId, input.role);
  }

  await userRepo.assignGlobalRole(input.targetUserId, input.role);

  // Re-fetch to return updated user
  return (await userRepo.findById(input.targetUserId))!;
}
