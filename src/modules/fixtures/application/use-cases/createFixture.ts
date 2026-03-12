import { MatchdayNotFoundError } from "../../../matchdays/domain/errors/matchdayErrors";
import type { IMatchdayRepository } from "../../../matchdays/infrastructure/repositories/matchdayRepository";
import type { ITeamRepository } from "../../../teams/infrastructure/repositories/teamRepository";
import type { Fixture } from "../../domain/fixture";
import {
  FixtureAlreadyExistsError,
  FixtureMatchdayNotInDraftError,
  FixtureTeamNotInSeasonError,
  FixtureTeamsMustBeDifferentError,
} from "../../domain/errors/fixtureErrors";
import type { IFixtureRepository } from "../../infrastructure/repositories/fixtureRepository";

export type CreateFixtureInput = {
  matchdayId: string;
  homeTeamId: string;
  awayTeamId: string;
  scheduledAt: Date;
};

export async function createFixture(
  matchdayRepo: IMatchdayRepository,
  teamRepo: ITeamRepository,
  fixtureRepo: IFixtureRepository,
  input: CreateFixtureInput
): Promise<Fixture> {
  // Rule 1: matchday must exist
  const matchday = await matchdayRepo.findById(input.matchdayId);
  if (matchday === null) {
    throw new MatchdayNotFoundError(input.matchdayId);
  }

  // Rule 2: matchday must be in DRAFT (adding fixtures to open/closed matchdays is not allowed)
  if (matchday.status !== "DRAFT") {
    throw new FixtureMatchdayNotInDraftError(input.matchdayId);
  }

  // Rule 3: teams must be different
  if (input.homeTeamId === input.awayTeamId) {
    throw new FixtureTeamsMustBeDifferentError();
  }

  // Rule 4: both teams must exist and belong to the matchday's season
  const homeTeam = await teamRepo.findById(input.homeTeamId);
  if (homeTeam === null || homeTeam.seasonId !== matchday.seasonId) {
    throw new FixtureTeamNotInSeasonError(input.homeTeamId, matchday.seasonId);
  }

  const awayTeam = await teamRepo.findById(input.awayTeamId);
  if (awayTeam === null || awayTeam.seasonId !== matchday.seasonId) {
    throw new FixtureTeamNotInSeasonError(input.awayTeamId, matchday.seasonId);
  }

  // Rule 5: no duplicate fixture for these two teams in this matchday (either direction)
  const existingFixture = await fixtureRepo.findByTeamsInMatchday(
    input.matchdayId,
    input.homeTeamId,
    input.awayTeamId
  );
  if (existingFixture !== null) {
    throw new FixtureAlreadyExistsError(
      input.matchdayId,
      input.homeTeamId,
      input.awayTeamId
    );
  }

  return fixtureRepo.create({
    seasonId: matchday.seasonId,
    matchdayId: input.matchdayId,
    stage: matchday.stage,   // derived from matchday
    homeTeamId: input.homeTeamId,
    awayTeamId: input.awayTeamId,
    scheduledAt: input.scheduledAt,
  });
}
