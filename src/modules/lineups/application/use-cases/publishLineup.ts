import { UserNotFoundError } from "../../../users/domain/errors/userErrors";
import type { IUserRepository } from "../../../users/infrastructure/repositories/userRepository";
import type { Lineup } from "../../domain/lineup";
import {
  LineupNotFoundError,
  LineupNotLockedError,
} from "../../domain/errors/lineupErrors";
import type { ILineupRepository } from "../../infrastructure/repositories/lineupRepository";

export type PublishLineupInput = {
  lineupId: string;
  publishedByUserId: string;
};

export async function publishLineup(
  lineupRepo: ILineupRepository,
  userRepo: IUserRepository,
  input: PublishLineupInput
): Promise<Lineup> {
  // Rule 1: lineup must exist
  const lineup = await lineupRepo.findById(input.lineupId);
  if (lineup === null) throw new LineupNotFoundError(input.lineupId);

  // Rule 2: lineup must be LOCKED to publish
  if (lineup.status !== "LOCKED") {
    throw new LineupNotLockedError(input.lineupId, lineup.status);
  }

  // Rule 3: acting user must exist
  // TODO: verify user has ADMIN role (requires auth)
  const user = await userRepo.findById(input.publishedByUserId);
  if (user === null) throw new UserNotFoundError(input.publishedByUserId);

  return lineupRepo.publish(lineup.id, new Date(), lineup.version);
}
