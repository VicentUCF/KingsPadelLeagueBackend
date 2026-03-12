import { FixtureNotFoundError } from "../../../fixtures/domain/errors/fixtureErrors";
import type { IFixtureRepository } from "../../../fixtures/infrastructure/repositories/fixtureRepository";
import type { ILineupRepository } from "../../../lineups/infrastructure/repositories/lineupRepository";
import { PAIR_POINTS } from "../../../lineups/domain/lineup";
import type { PairType } from "../../../lineups/domain/lineup";
import { UserNotFoundError } from "../../../users/domain/errors/userErrors";
import type { IUserRepository } from "../../../users/infrastructure/repositories/userRepository";
import type { PairMatch } from "../../domain/pairMatch";
import {
  FixtureNotPlayableError,
  LineupsNotPublishedError,
} from "../../domain/errors/resultErrors";
import type { IPairMatchRepository } from "../../infrastructure/repositories/pairMatchRepository";

export type RegisterPairMatchResultInput = {
  fixtureId: string;
  pairType: PairType;
  homeSetsWon: number;
  awaySetsWon: number;
  homeGamesWon: number;
  awayGamesWon: number;
  registeredByUserId: string;
};

export async function registerPairMatchResult(
  fixtureRepo: IFixtureRepository,
  lineupRepo: ILineupRepository,
  pairMatchRepo: IPairMatchRepository,
  userRepo: IUserRepository,
  input: RegisterPairMatchResultInput
): Promise<PairMatch> {
  // Rule 1: fixture must exist
  const fixture = await fixtureRepo.findById(input.fixtureId);
  if (fixture === null) throw new FixtureNotFoundError(input.fixtureId);

  // Rule 2: fixture must be in a playable state
  const playableStatuses = ["SCHEDULED", "READY", "IN_PROGRESS"] as const;
  if (!(playableStatuses as readonly string[]).includes(fixture.status)) {
    throw new FixtureNotPlayableError(input.fixtureId, fixture.status);
  }

  // Rule 3: acting user must exist
  const user = await userRepo.findById(input.registeredByUserId);
  if (user === null) throw new UserNotFoundError(input.registeredByUserId);

  // Rule 4: both lineups must be PUBLISHED
  const homeLineup = await lineupRepo.findByFixtureAndTeam(input.fixtureId, fixture.homeTeamId);
  const awayLineup = await lineupRepo.findByFixtureAndTeam(input.fixtureId, fixture.awayTeamId);

  if (homeLineup === null || homeLineup.status !== "PUBLISHED" ||
      awayLineup === null || awayLineup.status !== "PUBLISHED") {
    throw new LineupsNotPublishedError(input.fixtureId);
  }

  // Rule 5: extract the correct pair from each lineup
  const homeLineupPair = homeLineup.pairs.find((p) => p.pairType === input.pairType);
  const awayLineupPair = awayLineup.pairs.find((p) => p.pairType === input.pairType);

  if (homeLineupPair === undefined || awayLineupPair === undefined) {
    throw new LineupsNotPublishedError(input.fixtureId);
  }

  // Rule 6: determine winner by sets won
  const winnerTeamId =
    input.homeSetsWon >= input.awaySetsWon ? fixture.homeTeamId : fixture.awayTeamId;
  const loserTeamId =
    winnerTeamId === fixture.homeTeamId ? fixture.awayTeamId : fixture.homeTeamId;

  return pairMatchRepo.upsert({
    fixtureId: input.fixtureId,
    pairType: input.pairType,
    homeLineupPairId: homeLineupPair.id,
    awayLineupPairId: awayLineupPair.id,
    pointsValue: PAIR_POINTS[input.pairType],
    status: "PLAYED",
    homeSetsWon: input.homeSetsWon,
    awaySetsWon: input.awaySetsWon,
    homeGamesWon: input.homeGamesWon,
    awayGamesWon: input.awayGamesWon,
    winnerTeamId,
    loserTeamId,
  });
}
