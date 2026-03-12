import { AppError } from "../../../../shared/errors/AppError";
import type { FixtureStatus } from "../../../fixtures/domain/fixture";
import type { PairType } from "../../../lineups/domain/lineup";

export class FixtureNotPlayableError extends AppError {
  constructor(fixtureId: string, status: FixtureStatus) {
    super(
      `Fixture '${fixtureId}' cannot record results in status '${status}'`,
      "FIXTURE_NOT_PLAYABLE",
      422,
      { fixtureId, status }
    );
  }
}

export class LineupsNotPublishedError extends AppError {
  constructor(fixtureId: string) {
    super(
      `Both lineups for fixture '${fixtureId}' must be PUBLISHED before recording results`,
      "LINEUPS_NOT_PUBLISHED",
      422,
      { fixtureId }
    );
  }
}

export class PairMatchAlreadyPlayedError extends AppError {
  constructor(fixtureId: string, pairType: PairType) {
    super(
      `Pair match '${pairType}' for fixture '${fixtureId}' has already been played`,
      "PAIR_MATCH_ALREADY_PLAYED",
      422,
      { fixtureId, pairType }
    );
  }
}

export class FixtureNotReadyToCloseError extends AppError {
  constructor(fixtureId: string, reason: string) {
    super(
      `Fixture '${fixtureId}' cannot be closed: ${reason}`,
      "FIXTURE_NOT_READY_TO_CLOSE",
      422,
      { fixtureId, reason }
    );
  }
}

export class SanctionDuplicateError extends AppError {
  constructor(dedupeKey: string) {
    super(
      `A sanction with dedupeKey '${dedupeKey}' already exists for this season`,
      "SANCTION_DUPLICATE",
      409,
      { dedupeKey }
    );
  }
}
