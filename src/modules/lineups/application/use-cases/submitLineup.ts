import { MatchdayNotFoundError } from "../../../matchdays/domain/errors/matchdayErrors";
import type { IMatchdayRepository } from "../../../matchdays/infrastructure/repositories/matchdayRepository";
import { FixtureNotFoundError } from "../../../fixtures/domain/errors/fixtureErrors";
import type { IFixtureRepository } from "../../../fixtures/infrastructure/repositories/fixtureRepository";
import { UserNotFoundError } from "../../../users/domain/errors/userErrors";
import type { IUserRepository } from "../../../users/infrastructure/repositories/userRepository";
import type { IMembershipRepository } from "../../../roster/infrastructure/repositories/membershipRepository";
import { validatePairs } from "../../domain/lineup";
import type { Lineup, PairInput } from "../../domain/lineup";
import {
  LineupAlreadyLockedError,
  LineupDeadlinePassedError,
  LineupInvalidPairsError,
  LineupPlayerNotEligibleError,
  LineupTeamNotInFixtureError,
} from "../../domain/errors/lineupErrors";
import type { ILineupRepository } from "../../infrastructure/repositories/lineupRepository";

export type SubmitLineupInput = {
  fixtureId: string;
  teamId: string;
  submittedByUserId: string;
  pairs: PairInput[];
};

/** Fixture statuses that allow lineup submission */
const SUBMITTABLE_FIXTURE_STATUSES = new Set(["SCHEDULED", "READY", "IN_PROGRESS"]);

export async function submitLineup(
  fixtureRepo: IFixtureRepository,
  matchdayRepo: IMatchdayRepository,
  membershipRepo: IMembershipRepository,
  lineupRepo: ILineupRepository,
  userRepo: IUserRepository,
  input: SubmitLineupInput
): Promise<Lineup> {
  // Rule 1: fixture must exist
  const fixture = await fixtureRepo.findById(input.fixtureId);
  if (fixture === null) throw new FixtureNotFoundError(input.fixtureId);

  // Rule 2: fixture must be in a submittable state
  if (!SUBMITTABLE_FIXTURE_STATUSES.has(fixture.status)) {
    throw new LineupDeadlinePassedError(input.fixtureId, new Date());
  }

  // Rule 3: team must participate in this fixture
  if (fixture.homeTeamId !== input.teamId && fixture.awayTeamId !== input.teamId) {
    throw new LineupTeamNotInFixtureError(input.teamId, input.fixtureId);
  }

  // Rule 4: lineup deadline must not have passed
  const matchday = await matchdayRepo.findById(fixture.matchdayId);
  if (matchday === null) throw new MatchdayNotFoundError(fixture.matchdayId);

  const now = new Date();
  if (now > matchday.lineupDeadlineAt) {
    throw new LineupDeadlinePassedError(input.fixtureId, matchday.lineupDeadlineAt);
  }

  // Rule 5: submitting user must exist
  // TODO: verify user has PRESIDENT role for this team (requires auth)
  const user = await userRepo.findById(input.submittedByUserId);
  if (user === null) throw new UserNotFoundError(input.submittedByUserId);

  // Rule 6: pair structure must be valid (exactly PAIR_ONE + PAIR_TWO, 4 unique players)
  validatePairs(input.pairs, (reason) => {
    throw new LineupInvalidPairsError(reason);
  });

  // Rule 7: all players must be eligible for this team+fixture
  for (const pair of input.pairs) {
    for (const playerId of [pair.playerOneId, pair.playerTwoId]) {
      const eligible = await membershipRepo.findEligibleMembership(
        playerId,
        input.teamId,
        input.fixtureId,
        fixture.scheduledAt
      );
      if (eligible === null) {
        throw new LineupPlayerNotEligibleError(playerId, input.teamId, input.fixtureId);
      }
    }
  }

  // Rule 8: create or update the lineup
  const existing = await lineupRepo.findByFixtureAndTeam(input.fixtureId, input.teamId);

  if (existing === null) {
    return lineupRepo.submitNew(
      {
        fixtureId: input.fixtureId,
        teamId: input.teamId,
        submittedByUserId: input.submittedByUserId,
        pairs: input.pairs,
      },
      now
    );
  }

  // Lineup exists — only allow changes if not locked/published
  if (existing.status === "LOCKED" || existing.status === "PUBLISHED") {
    throw new LineupAlreadyLockedError(existing.id, existing.status);
  }

  return lineupRepo.reSubmit(
    existing.id,
    input.pairs,
    input.submittedByUserId,
    now,
    existing.version
  );
}
