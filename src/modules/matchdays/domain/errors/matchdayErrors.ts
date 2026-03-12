import { AppError } from "../../../../shared/errors/AppError";
import type { MatchdayStage } from "../matchday";

export class MatchdayNotFoundError extends AppError {
  constructor(id: string) {
    super(`Matchday '${id}' not found`, "MATCHDAY_NOT_FOUND", 404);
  }
}

export class MatchdayNumberAlreadyExistsError extends AppError {
  constructor(number: number, stage: MatchdayStage, seasonId: string) {
    super(
      `Matchday number ${number} for stage '${stage}' already exists in this season`,
      "MATCHDAY_NUMBER_ALREADY_EXISTS",
      409,
      { number, stage, seasonId }
    );
  }
}

export class MatchdayInvalidDatesError extends AppError {
  constructor(reason: string) {
    super(reason, "MATCHDAY_INVALID_DATES", 422);
  }
}

export class MatchdaySeasonArchivedError extends AppError {
  constructor(seasonId: string) {
    super(
      `Cannot create a matchday in an archived season '${seasonId}'`,
      "MATCHDAY_SEASON_ARCHIVED",
      422,
      { seasonId }
    );
  }
}
