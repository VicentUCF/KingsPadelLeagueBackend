import { describe, it, expect, vi, beforeEach } from "vitest";
import type { MockedFunction } from "vitest";
import { forceLineupChange, type ForceLineupChangeInput } from "../forceLineupChange";
import type { ILineupRepository } from "../../../infrastructure/repositories/lineupRepository";
import type { IFixtureRepository } from "../../../../fixtures/infrastructure/repositories/fixtureRepository";
import type { IMembershipRepository } from "../../../../roster/infrastructure/repositories/membershipRepository";
import type { IUserRepository } from "../../../../users/infrastructure/repositories/userRepository";
import type { Lineup, PairInput } from "../../../domain/lineup";
import type { Fixture } from "../../../../fixtures/domain/fixture";
import type { TeamMembership } from "../../../../roster/domain/membership";
import {
  LineupAlreadyPublishedError,
  LineupInvalidPairsError,
  LineupNotFoundError,
  LineupPlayerNotEligibleError,
} from "../../../domain/errors/lineupErrors";
import { UserNotFoundError } from "../../../../users/domain/errors/userErrors";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const PAST = new Date(Date.now() - 3_600_000);
const NOW = new Date();
const FUTURE = new Date(Date.now() + 3_600_000);

const VALID_PAIRS: PairInput[] = [
  { pairType: "PAIR_ONE", playerOneId: "p1", playerTwoId: "p2" },
  { pairType: "PAIR_TWO", playerOneId: "p3", playerTwoId: "p4" },
];

function makeLineup(overrides: Partial<Lineup> = {}): Lineup {
  return {
    id: "lineup-1", fixtureId: "fixture-1", teamId: "team-1",
    submittedByUserId: "user-president", lastModifiedByUserId: null,
    submittedAt: NOW, lockedAt: NOW, publishedAt: null,
    status: "LOCKED", isAdminOverride: false, overrideReason: null,
    version: 1, createdAt: NOW, updatedAt: NOW,
    pairs: [
      { id: "pair-1", lineupId: "lineup-1", pairType: "PAIR_ONE", playerOneId: "p1", playerTwoId: "p2", createdAt: NOW, updatedAt: NOW },
      { id: "pair-2", lineupId: "lineup-1", pairType: "PAIR_TWO", playerOneId: "p3", playerTwoId: "p4", createdAt: NOW, updatedAt: NOW },
    ],
    ...overrides,
  };
}

function makeFixture(overrides: Partial<Fixture> = {}): Fixture {
  return {
    id: "fixture-1", seasonId: "season-1", matchdayId: "matchday-1",
    stage: "REGULAR", homeTeamId: "team-1", awayTeamId: "team-2",
    scheduledAt: FUTURE, playedAt: null, status: "SCHEDULED",
    homePointsAwarded: null, awayPointsAwarded: null,
    winnerTeamId: null, loserTeamId: null,
    isForfeit: false, forfeitReason: null, version: 1,
    createdAt: NOW, updatedAt: NOW, canceledAt: null,
    ...overrides,
  };
}

function makeMembership(playerId: string): TeamMembership {
  return {
    id: `mem-${playerId}`, seasonId: "season-1", teamId: "team-1", playerId,
    fixtureId: null, type: "REGULAR", status: "ACTIVE",
    effectiveFrom: PAST, effectiveTo: null,
    approvedByUserId: null, approvalNotes: null, removedAt: null,
    createdAt: NOW, updatedAt: NOW,
  };
}

function makeMockLineupRepo(): ILineupRepository {
  return {
    submitNew: vi.fn(), reSubmit: vi.fn(), lock: vi.fn(), publish: vi.fn(),
    forceChange: vi.fn().mockResolvedValue(makeLineup({ status: "LOCKED", isAdminOverride: true, overrideReason: "admin fix" })),
    findById: vi.fn().mockResolvedValue(makeLineup()),
    findByFixtureAndTeam: vi.fn().mockResolvedValue(null),
    findAllByFixture: vi.fn().mockResolvedValue([]),
  };
}

function makeMockFixtureRepo(): IFixtureRepository {
  return {
    create: vi.fn(), findById: vi.fn().mockResolvedValue(makeFixture()),
    findAllByMatchday: vi.fn().mockResolvedValue([]),
    findByTeamsInMatchday: vi.fn().mockResolvedValue(null),
    findAllPlayedBySeason: vi.fn().mockResolvedValue([]),
    markAsPlayed: vi.fn(),
  };
}

function makeMockMembershipRepo(): IMembershipRepository {
  return {
    create: vi.fn(), findById: vi.fn().mockResolvedValue(null),
    findActiveRegularByPlayerAndTeam: vi.fn().mockResolvedValue(null),
    findActiveRegularByPlayerInSeason: vi.fn().mockResolvedValue(null),
    findActiveGuestByPlayerAndFixture: vi.fn().mockResolvedValue(null),
    findActiveGuestByTeamAndFixture: vi.fn().mockResolvedValue(null),
    findAllActiveByTeamAndSeason: vi.fn().mockResolvedValue([]),
    updateToRemoved: vi.fn(),
    findEligibleMembership: vi.fn().mockImplementation((playerId: string) =>
      Promise.resolve(makeMembership(playerId))
    ),
  };
}

function makeMockUserRepo() {
  return { findById: vi.fn().mockResolvedValue({ id: "user-admin" }) } as unknown as IUserRepository;
}

function makeValidInput(overrides: Partial<ForceLineupChangeInput> = {}): ForceLineupChangeInput {
  return {
    lineupId: "lineup-1", adminUserId: "user-admin",
    overrideReason: "admin fix", pairs: VALID_PAIRS,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("forceLineupChange", () => {
  let lineupRepo: ILineupRepository;
  let fixtureRepo: IFixtureRepository;
  let membershipRepo: IMembershipRepository;
  let userRepo: IUserRepository;

  beforeEach(() => {
    lineupRepo = makeMockLineupRepo();
    fixtureRepo = makeMockFixtureRepo();
    membershipRepo = makeMockMembershipRepo();
    userRepo = makeMockUserRepo();
  });

  const run = (input?: Partial<ForceLineupChangeInput>) =>
    forceLineupChange(lineupRepo, fixtureRepo, membershipRepo, userRepo, makeValidInput(input));

  it("force-changes a LOCKED lineup and sets isAdminOverride", async () => {
    const result = await run();
    expect(lineupRepo.forceChange).toHaveBeenCalledWith(
      "lineup-1", VALID_PAIRS, "user-admin", "admin fix", 1
    );
    expect(result.isAdminOverride).toBe(true);
  });

  it("force-changes a SUBMITTED lineup", async () => {
    (lineupRepo.findById as MockedFunction<ILineupRepository["findById"]>)
      .mockResolvedValue(makeLineup({ status: "SUBMITTED", lockedAt: null }));
    await run();
    expect(lineupRepo.forceChange).toHaveBeenCalled();
  });

  it("throws LineupNotFoundError when lineup does not exist", async () => {
    (lineupRepo.findById as MockedFunction<ILineupRepository["findById"]>).mockResolvedValue(null);
    await expect(run()).rejects.toThrow(LineupNotFoundError);
    expect(lineupRepo.forceChange).not.toHaveBeenCalled();
  });

  it("throws LineupAlreadyPublishedError when lineup is PUBLISHED", async () => {
    (lineupRepo.findById as MockedFunction<ILineupRepository["findById"]>)
      .mockResolvedValue(makeLineup({ status: "PUBLISHED", publishedAt: NOW }));
    await expect(run()).rejects.toThrow(LineupAlreadyPublishedError);
    expect(lineupRepo.forceChange).not.toHaveBeenCalled();
  });

  it("throws UserNotFoundError when admin user does not exist", async () => {
    (userRepo.findById as MockedFunction<IUserRepository["findById"]>).mockResolvedValue(null);
    await expect(run()).rejects.toThrow(UserNotFoundError);
    expect(lineupRepo.forceChange).not.toHaveBeenCalled();
  });

  it("throws LineupInvalidPairsError when pairs have duplicate player within same pair", async () => {
    const badPairs: PairInput[] = [
      { pairType: "PAIR_ONE", playerOneId: "p1", playerTwoId: "p1" },
      { pairType: "PAIR_TWO", playerOneId: "p3", playerTwoId: "p4" },
    ];
    await expect(run({ pairs: badPairs })).rejects.toThrow(LineupInvalidPairsError);
    expect(lineupRepo.forceChange).not.toHaveBeenCalled();
  });

  it("throws LineupInvalidPairsError when a player appears in both pairs", async () => {
    const badPairs: PairInput[] = [
      { pairType: "PAIR_ONE", playerOneId: "p1", playerTwoId: "p2" },
      { pairType: "PAIR_TWO", playerOneId: "p1", playerTwoId: "p4" },
    ];
    await expect(run({ pairs: badPairs })).rejects.toThrow(LineupInvalidPairsError);
  });

  it("throws LineupPlayerNotEligibleError when a player is not eligible", async () => {
    (membershipRepo.findEligibleMembership as MockedFunction<IMembershipRepository["findEligibleMembership"]>)
      .mockImplementation((playerId: string) =>
        playerId === "p1" ? Promise.resolve(null) : Promise.resolve(makeMembership(playerId))
      );
    await expect(run()).rejects.toThrow(LineupPlayerNotEligibleError);
    expect(lineupRepo.forceChange).not.toHaveBeenCalled();
  });

  it("passes the lineup version to forceChange for optimistic locking", async () => {
    (lineupRepo.findById as MockedFunction<ILineupRepository["findById"]>)
      .mockResolvedValue(makeLineup({ version: 7 }));
    await run();
    expect(lineupRepo.forceChange).toHaveBeenCalledWith(
      "lineup-1", VALID_PAIRS, "user-admin", "admin fix", 7
    );
  });
});
