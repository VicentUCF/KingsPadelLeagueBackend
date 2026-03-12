import { SeasonNotFoundError } from "../../../seasons/domain/errors/seasonErrors";
import type { ISeasonRepository } from "../../../seasons/infrastructure/repositories/seasonRepository";
import type { Matchday, MatchdayStage } from "../../domain/matchday";
import {
  MatchdayInvalidDatesError,
  MatchdayNumberAlreadyExistsError,
  MatchdaySeasonArchivedError,
} from "../../domain/errors/matchdayErrors";
import type { IMatchdayRepository } from "../../infrastructure/repositories/matchdayRepository";

export type CreateMatchdayInput = {
  seasonId: string;
  number: number;
  stage: MatchdayStage;
  name: string;
  description?: string;
  lineupDeadlineAt: Date;
  lineupsPublishAt: Date;
  scheduledDate: Date;
};

export async function createMatchday(
  seasonRepo: ISeasonRepository,
  matchdayRepo: IMatchdayRepository,
  input: CreateMatchdayInput
): Promise<Matchday> {
  // Rule 1: season must exist
  const season = await seasonRepo.findById(input.seasonId);
  if (season === null) {
    throw new SeasonNotFoundError(input.seasonId);
  }

  // Rule 2: cannot create matchdays in an archived season
  if (season.status === "ARCHIVED") {
    throw new MatchdaySeasonArchivedError(input.seasonId);
  }

  // Rule 3: date ordering must be valid
  // lineupDeadlineAt < lineupsPublishAt <= scheduledDate
  if (input.lineupDeadlineAt >= input.lineupsPublishAt) {
    throw new MatchdayInvalidDatesError(
      "lineupDeadlineAt must be before lineupsPublishAt"
    );
  }
  if (input.lineupsPublishAt > input.scheduledDate) {
    throw new MatchdayInvalidDatesError(
      "lineupsPublishAt must not be after scheduledDate"
    );
  }

  // Rule 4: (number, stage) must be unique within the season
  const existing = await matchdayRepo.findByNumberStageAndSeason(
    input.number,
    input.stage,
    input.seasonId
  );
  if (existing !== null) {
    throw new MatchdayNumberAlreadyExistsError(
      input.number,
      input.stage,
      input.seasonId
    );
  }

  return matchdayRepo.create({
    seasonId: input.seasonId,
    number: input.number,
    stage: input.stage,
    name: input.name,
    description: input.description,
    lineupDeadlineAt: input.lineupDeadlineAt,
    lineupsPublishAt: input.lineupsPublishAt,
    scheduledDate: input.scheduledDate,
  });
}
