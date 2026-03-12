import { UserNotFoundError } from "../../../users/domain/errors/userErrors";
import type { IUserRepository } from "../../../users/infrastructure/repositories/userRepository";
import type { Lineup } from "../../domain/lineup";
import {
  LineupNotFoundError,
  LineupNotSubmittedError,
} from "../../domain/errors/lineupErrors";
import type { ILineupRepository } from "../../infrastructure/repositories/lineupRepository";

export type LockLineupInput = {
  lineupId: string;
  lockedByUserId: string;
};

export async function lockLineup(
  lineupRepo: ILineupRepository,
  userRepo: IUserRepository,
  input: LockLineupInput
): Promise<Lineup> {
  // Rule 1: lineup must exist
  const lineup = await lineupRepo.findById(input.lineupId);
  if (lineup === null) throw new LineupNotFoundError(input.lineupId);

  // Rule 2: lineup must be in SUBMITTED status to lock
  if (lineup.status !== "SUBMITTED") {
    throw new LineupNotSubmittedError(input.lineupId, lineup.status);
  }

  // Rule 3: acting user must exist
  // TODO: verify user has ADMIN role (requires auth)
  const user = await userRepo.findById(input.lockedByUserId);
  if (user === null) throw new UserNotFoundError(input.lockedByUserId);

  return lineupRepo.lock(lineup.id, new Date(), lineup.version);
}
