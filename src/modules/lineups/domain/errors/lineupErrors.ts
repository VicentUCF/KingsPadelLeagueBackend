import { AppError } from "../../../../shared/errors/AppError";
import type { LineupStatus } from "../lineup";

export class LineupNotFoundError extends AppError {
  constructor(id: string) {
    super(`Lineup '${id}' not found`, "LINEUP_NOT_FOUND", 404);
  }
}

export class LineupTeamNotInFixtureError extends AppError {
  constructor(teamId: string, fixtureId: string) {
    super(
      `Team '${teamId}' does not participate in fixture '${fixtureId}'`,
      "LINEUP_TEAM_NOT_IN_FIXTURE",
      422,
      { teamId, fixtureId }
    );
  }
}

export class LineupDeadlinePassedError extends AppError {
  constructor(fixtureId: string, deadline: Date) {
    super(
      `Lineup deadline for fixture '${fixtureId}' has passed (${deadline.toISOString()})`,
      "LINEUP_DEADLINE_PASSED",
      422,
      { fixtureId, deadline }
    );
  }
}

export class LineupAlreadyLockedError extends AppError {
  constructor(lineupId: string, status: LineupStatus) {
    super(
      `Lineup '${lineupId}' cannot be modified — current status: '${status}'`,
      "LINEUP_ALREADY_LOCKED",
      422,
      { lineupId, status }
    );
  }
}

export class LineupNotSubmittedError extends AppError {
  constructor(lineupId: string, status: LineupStatus) {
    super(
      `Lineup '${lineupId}' must be SUBMITTED to lock — current status: '${status}'`,
      "LINEUP_NOT_SUBMITTED",
      422,
      { lineupId, status }
    );
  }
}

export class LineupNotLockedError extends AppError {
  constructor(lineupId: string, status: LineupStatus) {
    super(
      `Lineup '${lineupId}' must be LOCKED to publish — current status: '${status}'`,
      "LINEUP_NOT_LOCKED",
      422,
      { lineupId, status }
    );
  }
}

export class LineupAlreadyPublishedError extends AppError {
  constructor(lineupId: string) {
    super(
      `Lineup '${lineupId}' is already PUBLISHED and cannot be changed`,
      "LINEUP_ALREADY_PUBLISHED",
      422,
      { lineupId }
    );
  }
}

export class LineupInvalidPairsError extends AppError {
  constructor(reason: string) {
    super(reason, "LINEUP_INVALID_PAIRS", 422);
  }
}

export class LineupPlayersDuplicateError extends AppError {
  constructor() {
    super(
      "All 4 players across both pairs must be unique",
      "LINEUP_PLAYERS_DUPLICATE",
      422
    );
  }
}

export class LineupPlayerNotEligibleError extends AppError {
  constructor(playerId: string, teamId: string, fixtureId: string) {
    super(
      `Player '${playerId}' is not eligible for team '${teamId}' in fixture '${fixtureId}'`,
      "LINEUP_PLAYER_NOT_ELIGIBLE",
      422,
      { playerId, teamId, fixtureId }
    );
  }
}
