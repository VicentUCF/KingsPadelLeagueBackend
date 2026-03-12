import { FixtureNotFoundError } from "../../../fixtures/domain/errors/fixtureErrors";
import type { IFixtureRepository } from "../../../fixtures/infrastructure/repositories/fixtureRepository";
import { UserNotFoundError } from "../../../users/domain/errors/userErrors";
import type { IUserRepository } from "../../../users/infrastructure/repositories/userRepository";
import type { IMembershipRepository } from "../../../roster/infrastructure/repositories/membershipRepository";
import { validatePairs } from "../../domain/lineup";
import type { Lineup, PairInput } from "../../domain/lineup";
import {
  LineupAlreadyPublishedError,
  LineupInvalidPairsError,
  LineupNotFoundError,
  LineupPlayerNotEligibleError,
} from "../../domain/errors/lineupErrors";
import type { ILineupRepository } from "../../infrastructure/repositories/lineupRepository";

export type ForceLineupChangeInput = {
  lineupId: string;
  adminUserId: string;
  overrideReason: string;
  pairs: PairInput[];
};

export async function forceLineupChange(
  lineupRepo: ILineupRepository,
  fixtureRepo: IFixtureRepository,
  membershipRepo: IMembershipRepository,
  userRepo: IUserRepository,
  input: ForceLineupChangeInput
): Promise<Lineup> {
  // Rule 1: lineup must exist
  const lineup = await lineupRepo.findById(input.lineupId);
  if (lineup === null) throw new LineupNotFoundError(input.lineupId);

  // Rule 2: cannot force-change a PUBLISHED lineup
  if (lineup.status === "PUBLISHED") {
    throw new LineupAlreadyPublishedError(input.lineupId);
  }

  // Rule 3: admin user must exist
  // TODO: verify user has ADMIN role (requires auth)
  const user = await userRepo.findById(input.adminUserId);
  if (user === null) throw new UserNotFoundError(input.adminUserId);

  // Rule 4: pair structure must be valid
  validatePairs(input.pairs, (reason) => {
    throw new LineupInvalidPairsError(reason);
  });

  // Rule 5: players must still be eligible (admin override doesn't bypass eligibility)
  const fixture = await fixtureRepo.findById(lineup.fixtureId);
  if (fixture === null) throw new FixtureNotFoundError(lineup.fixtureId);

  for (const pair of input.pairs) {
    for (const playerId of [pair.playerOneId, pair.playerTwoId]) {
      const eligible = await membershipRepo.findEligibleMembership(
        playerId,
        lineup.teamId,
        lineup.fixtureId,
        fixture.scheduledAt
      );
      if (eligible === null) {
        throw new LineupPlayerNotEligibleError(playerId, lineup.teamId, lineup.fixtureId);
      }
    }
  }

  return lineupRepo.forceChange(
    lineup.id,
    input.pairs,
    input.adminUserId,
    input.overrideReason,
    lineup.version
  );
}
