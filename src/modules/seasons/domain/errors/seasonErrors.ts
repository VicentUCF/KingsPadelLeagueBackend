import { AppError } from "../../../../shared/errors/AppError";
import type { SeasonStatus } from "../season";

export class SeasonNotFoundError extends AppError {
  constructor(id: string) {
    super(`Season '${id}' not found`, "SEASON_NOT_FOUND", 404);
  }
}

export class SeasonAlreadyActiveError extends AppError {
  constructor() {
    super("A season is already active", "SEASON_ALREADY_ACTIVE", 409);
  }
}

export class SeasonSlugAlreadyExistsError extends AppError {
  constructor(slug: string) {
    super(
      `Season with slug '${slug}' already exists`,
      "SEASON_SLUG_ALREADY_EXISTS",
      409
    );
  }
}

export class SeasonInvalidStatusTransitionError extends AppError {
  constructor(from: SeasonStatus, to: SeasonStatus) {
    super(
      `Cannot transition season from '${from}' to '${to}'`,
      "SEASON_INVALID_STATUS_TRANSITION",
      422,
      { from, to }
    );
  }
}

export class SeasonConcurrentModificationError extends AppError {
  constructor(id: string) {
    super(
      `Season '${id}' was modified concurrently. Please retry.`,
      "SEASON_CONCURRENT_MODIFICATION",
      409
    );
  }
}
