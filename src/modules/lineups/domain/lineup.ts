export type LineupStatus = "DRAFT" | "SUBMITTED" | "LOCKED" | "PUBLISHED";
export type PairType = "PAIR_ONE" | "PAIR_TWO";

export const PAIR_POINTS: Record<PairType, number> = {
  PAIR_ONE: 3,
  PAIR_TWO: 2,
};

export type LineupPair = {
  id: string;
  lineupId: string;
  pairType: PairType;
  playerOneId: string;
  playerTwoId: string;
  createdAt: Date;
  updatedAt: Date;
};

/** Lineup always carries its pairs — they are meaningless in isolation */
export type Lineup = {
  id: string;
  fixtureId: string;
  teamId: string;
  submittedByUserId: string;
  lastModifiedByUserId: string | null;
  submittedAt: Date | null;
  lockedAt: Date | null;
  publishedAt: Date | null;
  status: LineupStatus;
  isAdminOverride: boolean;
  overrideReason: string | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
  pairs: LineupPair[];
};

/** Flat pair data used as input to use cases */
export type PairInput = {
  pairType: PairType;
  playerOneId: string;
  playerTwoId: string;
};

/**
 * Validates the business rules for a set of lineup pairs.
 * Throws a descriptive error if any rule is violated.
 * Pure function — no I/O, easy to test in isolation.
 */
export function validatePairs(
  pairs: PairInput[],
  throwError: (message: string) => never
): void {
  // Must have exactly PAIR_ONE and PAIR_TWO
  const pairTypes = pairs.map((p) => p.pairType).sort();
  if (
    pairTypes.length !== 2 ||
    pairTypes[0] !== "PAIR_ONE" ||
    pairTypes[1] !== "PAIR_TWO"
  ) {
    throwError("Lineup must contain exactly PAIR_ONE and PAIR_TWO");
  }

  // Within each pair: the two players must be different
  for (const pair of pairs) {
    if (pair.playerOneId === pair.playerTwoId) {
      throwError(`Players in ${pair.pairType} must be different`);
    }
  }

  // Across all pairs: all 4 players must be unique
  const allIds = pairs.flatMap((p) => [p.playerOneId, p.playerTwoId]);
  const unique = new Set(allIds);
  if (unique.size !== 4) {
    throwError("All 4 players across both pairs must be unique");
  }
}
