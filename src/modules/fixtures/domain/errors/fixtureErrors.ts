import { AppError } from "../../../../shared/errors/AppError";

export class FixtureNotFoundError extends AppError {
  constructor(id: string) {
    super(`Fixture '${id}' not found`, "FIXTURE_NOT_FOUND", 404);
  }
}

export class FixtureTeamsMustBeDifferentError extends AppError {
  constructor() {
    super(
      "Home team and away team must be different",
      "FIXTURE_TEAMS_MUST_BE_DIFFERENT",
      422
    );
  }
}

export class FixtureMatchdayNotInDraftError extends AppError {
  constructor(matchdayId: string) {
    super(
      `Cannot add fixtures to matchday '${matchdayId}' — it is not in DRAFT status`,
      "FIXTURE_MATCHDAY_NOT_IN_DRAFT",
      422,
      { matchdayId }
    );
  }
}

export class FixtureTeamNotInSeasonError extends AppError {
  constructor(teamId: string, seasonId: string) {
    super(
      `Team '${teamId}' does not belong to season '${seasonId}'`,
      "FIXTURE_TEAM_NOT_IN_SEASON",
      422,
      { teamId, seasonId }
    );
  }
}

export class FixtureAlreadyExistsError extends AppError {
  constructor(matchdayId: string, teamAId: string, teamBId: string) {
    super(
      `A fixture between these two teams already exists in matchday '${matchdayId}'`,
      "FIXTURE_ALREADY_EXISTS",
      409,
      { matchdayId, teamAId, teamBId }
    );
  }
}
