import { UserNotFoundError } from "../../../users/domain/errors/userErrors";
import type { IUserRepository } from "../../../users/infrastructure/repositories/userRepository";
import type { Player } from "../../domain/player";
import { UserAlreadyLinkedToPlayerError } from "../../domain/errors/playerErrors";
import type { IPlayerRepository } from "../../infrastructure/repositories/playerRepository";
import type { DominantSide } from "../../domain/player";

export type CreatePlayerInput = {
  userId?: string;
  firstName: string;
  lastName: string;
  nickName?: string;
  fullName?: string;
  profileImageUrl?: string;
  birthDate?: Date;
  dominantSide?: DominantSide;
  bio?: string;
};

export async function createPlayer(
  playerRepo: IPlayerRepository,
  userRepo: IUserRepository,
  input: CreatePlayerInput
): Promise<Player> {
  // If a userId is provided, validate the user exists and isn't already linked
  if (input.userId !== undefined) {
    const user = await userRepo.findById(input.userId);
    if (user === null) {
      throw new UserNotFoundError(input.userId);
    }

    const existingPlayer = await playerRepo.findByUserId(input.userId);
    if (existingPlayer !== null) {
      throw new UserAlreadyLinkedToPlayerError(input.userId);
    }
  }

  return playerRepo.create({
    userId: input.userId,
    firstName: input.firstName,
    lastName: input.lastName,
    nickName: input.nickName,
    fullName: input.fullName,
    profileImageUrl: input.profileImageUrl,
    birthDate: input.birthDate,
    dominantSide: input.dominantSide,
    bio: input.bio,
  });
}
