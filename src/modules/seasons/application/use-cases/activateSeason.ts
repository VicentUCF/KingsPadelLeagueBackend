import type { Season } from "../../domain/season";
import {
  SeasonAlreadyActiveError,
  SeasonInvalidStatusTransitionError,
  SeasonNotFoundError,
} from "../../domain/errors/seasonErrors";
import type { ISeasonRepository } from "../../infrastructure/repositories/seasonRepository";

export type ActivateSeasonInput = {
  seasonId: string;
};

export async function activateSeason(
  repo: ISeasonRepository,
  input: ActivateSeasonInput
): Promise<Season> {
  // Rule 1: season must exist
  const season = await repo.findById(input.seasonId);
  if (season === null) {
    throw new SeasonNotFoundError(input.seasonId);
  }

  // Rule 2: season must be in DRAFT — only valid source state for activation
  if (season.status !== "DRAFT") {
    throw new SeasonInvalidStatusTransitionError(season.status, "ACTIVE");
  }

  // Rule 3: no other season can be ACTIVE
  const activeSeason = await repo.findActive();
  if (activeSeason !== null) {
    throw new SeasonAlreadyActiveError();
  }

  // Activate with optimistic locking to prevent race conditions
  return repo.activateWithOptimisticLock(input.seasonId, season.version);
}
