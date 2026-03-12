import { FixtureNotFoundError } from "../../../fixtures/domain/errors/fixtureErrors";
import type { IFixtureRepository } from "../../../fixtures/infrastructure/repositories/fixtureRepository";
import { UserNotFoundError } from "../../../users/domain/errors/userErrors";
import type { IUserRepository } from "../../../users/infrastructure/repositories/userRepository";
import type { Fixture } from "../../../fixtures/domain/fixture";
import {
  FixtureNotPlayableError,
  FixtureNotReadyToCloseError,
} from "../../domain/errors/resultErrors";
import type { IPairMatchRepository } from "../../infrastructure/repositories/pairMatchRepository";

export type CloseFixtureInput = {
  fixtureId: string;
  closedByUserId: string;
};

export async function closeFixture(
  fixtureRepo: IFixtureRepository,
  pairMatchRepo: IPairMatchRepository,
  userRepo: IUserRepository,
  input: CloseFixtureInput
): Promise<Fixture> {
  // Rule 1: fixture must exist
  const fixture = await fixtureRepo.findById(input.fixtureId);
  if (fixture === null) throw new FixtureNotFoundError(input.fixtureId);

  // Rule 2: fixture must not already be in a terminal state
  const closableStatuses = ["SCHEDULED", "READY", "IN_PROGRESS"] as const;
  if (!(closableStatuses as readonly string[]).includes(fixture.status)) {
    throw new FixtureNotPlayableError(input.fixtureId, fixture.status);
  }

  // Rule 3: acting user must exist
  const user = await userRepo.findById(input.closedByUserId);
  if (user === null) throw new UserNotFoundError(input.closedByUserId);

  // Rule 4: both pair matches must be PLAYED
  const pairMatches = await pairMatchRepo.findAllByFixture(input.fixtureId);
  const playedPairMatches = pairMatches.filter((pm) => pm.status === "PLAYED");

  if (playedPairMatches.length < 2) {
    throw new FixtureNotReadyToCloseError(
      input.fixtureId,
      `only ${playedPairMatches.length}/2 pair matches are PLAYED`
    );
  }

  const hasPairOne = playedPairMatches.some((pm) => pm.pairType === "PAIR_ONE");
  const hasPairTwo = playedPairMatches.some((pm) => pm.pairType === "PAIR_TWO");

  if (!hasPairOne || !hasPairTwo) {
    throw new FixtureNotReadyToCloseError(
      input.fixtureId,
      "both PAIR_ONE and PAIR_TWO must be PLAYED"
    );
  }

  // Rule 5: compute points awarded to each team
  let homePointsAwarded = 0;
  let awayPointsAwarded = 0;

  for (const pm of playedPairMatches) {
    if (pm.winnerTeamId === fixture.homeTeamId) {
      homePointsAwarded += pm.pointsValue;
    } else {
      awayPointsAwarded += pm.pointsValue;
    }
  }

  // Rule 6: determine fixture winner (cannot tie: PAIR_ONE=3, PAIR_TWO=2, total always asymmetric)
  const winnerTeamId =
    homePointsAwarded > awayPointsAwarded ? fixture.homeTeamId : fixture.awayTeamId;
  const loserTeamId =
    winnerTeamId === fixture.homeTeamId ? fixture.awayTeamId : fixture.homeTeamId;

  return fixtureRepo.markAsPlayed(
    fixture.id,
    { homePointsAwarded, awayPointsAwarded, winnerTeamId, loserTeamId, playedAt: new Date() },
    fixture.version
  );
}
