import { UserNotFoundError } from "../../domain/errors/userErrors";
import type { IUserRepository } from "../../infrastructure/repositories/userRepository";
import type { User } from "../../domain/user";

export type GetUserProfileInput = {
  userId: string;
};

export async function getUserProfile(
  userRepo: IUserRepository,
  input: GetUserProfileInput
): Promise<User> {
  const user = await userRepo.findById(input.userId);
  if (user === null) throw new UserNotFoundError(input.userId);
  return user;
}
