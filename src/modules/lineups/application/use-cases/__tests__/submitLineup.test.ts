import { describe, it, expect, vi, beforeEach } from "vitest";
import type { MockedFunction } from "vitest";
import { submitLineup, type SubmitLineupInput } from "../submitLineup";
import type { IFixtureRepository } from "../../../../fixtures/infrastructure/repositories/fixtureRepository";
import type { IMatchdayRepository } from "../../../../matchdays/infrastructure/repositories/matchdayRepository";
import type { IMembershipRepository } from "../../../../roster/infrastructure/repositories/membershipRepository";
import type { ILineupRepository } from "../../../infrastructure/repositories/lineupRepository";
import type { IUserRepository } from "../../../../users/infrastructure/repositories/userRepository";
import type { Fixture } from "../../../../fixtures/domain/fixture";
import type { Matchday } from "../../../../matchdays/domain/matchday";
import type { TeamMembership } from "../../../../roster/domain/membership";
import type { Lineup, PairInput } from "../../../domain/lineup";
import { FixtureNotFoundError } from "../../../../fixtures/domain/errors/fixtureErrors";
import {
  LineupAlreadyLockedError,
  LineupDeadlinePassedError,
  LineupInvalidPairsError,
  LineupPlayerNotEligibleError,
  LineupTeamNotInFixtureError,
} from "../../../domain/errors/lineupErrors";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const FUTURE = new Date(Date.now() + 3_600_000); // 1h from now
const PAST = new Date(Date.now() - 3_600_000);
const NOW = new Date();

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

function makeMatchday(overrides: Partial<Matchday> = {}): Matchday {
  return {
    id: "matchday-1", seasonId: "season-1", number: 1, stage: "REGULAR",
    name: "Jornada 1", description: null,
    lineupDeadlineAt: FUTURE, // deadline in the future by default
    lineupsPublishAt: FUTURE,
    scheduledDate: FUTURE,
    status: "OPEN",
    createdAt: NOW, updatedAt: NOW, closedAt: null,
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

function makeLineup(overrides: Partial<Lineup> = {}): Lineup {
  return {
    id: "lineup-1", fixtureId: "fixture-1", teamId: "team-1",
    submittedByUserId: "user-president", lastModifiedByUserId: null,
    submittedAt: NOW, lockedAt: null, publishedAt: null,
    status: "SUBMITTED", isAdminOverride: false, overrideReason: null,
    version: 1, createdAt: NOW, updatedAt: NOW,
    pairs: [
      { id: "pair-1", lineupId: "lineup-1", pairType: "PAIR_ONE", playerOneId: "p1", playerTwoId: "p2", createdAt: NOW, updatedAt: NOW },
      { id: "pair-2", lineupId: "lineup-1", pairType: "PAIR_TWO", playerOneId: "p3", playerTwoId: "p4", createdAt: NOW, updatedAt: NOW },
    ],
    ...overrides,
  };
}

const VALID_PAIRS: PairInput[] = [
  { pairType: "PAIR_ONE", playerOneId: "p1", playerTwoId: "p2" },
  { pairType: "PAIR_TWO", playerOneId: "p3", playerTwoId: "p4" },
];

function makeValidInput(overrides: Partial<SubmitLineupInput> = {}): SubmitLineupInput {
  return {
    fixtureId: "fixture-1", teamId: "team-1",
    submittedByUserId: "user-president", pairs: VALID_PAIRS,
    ...overrides,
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

function makeMockMatchdayRepo(): IMatchdayRepository {
  return {
    create: vi.fn(), findById: vi.fn().mockResolvedValue(makeMatchday()),
    findAllBySeason: vi.fn().mockResolvedValue([]),
    findByNumberStageAndSeason: vi.fn().mockResolvedValue(null),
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
    // Eligible by default for all players
    findEligibleMembership: vi.fn().mockImplementation((playerId: string) =>
      Promise.resolve(makeMembership(playerId))
    ),
  };
}

function makeMockLineupRepo(): ILineupRepository {
  return {
    submitNew: vi.fn().mockResolvedValue(makeLineup()),
    reSubmit: vi.fn().mockResolvedValue(makeLineup()),
    lock: vi.fn(), publish: vi.fn(), forceChange: vi.fn(),
    findById: vi.fn().mockResolvedValue(null),
    findByFixtureAndTeam: vi.fn().mockResolvedValue(null),
    findAllByFixture: vi.fn().mockResolvedValue([]),
  };
}

function makeMockUserRepo() {
  return { findById: vi.fn().mockResolvedValue({ id: "user-president" }) } as unknown as IUserRepository;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("submitLineup", () => {
  let fixtureRepo: IFixtureRepository;
  let matchdayRepo: IMatchdayRepository;
  let membershipRepo: IMembershipRepository;
  let lineupRepo: ILineupRepository;
  let userRepo: IUserRepository;

  beforeEach(() => {
    fixtureRepo = makeMockFixtureRepo();
    matchdayRepo = makeMockMatchdayRepo();
    membershipRepo = makeMockMembershipRepo();
    lineupRepo = makeMockLineupRepo();
    userRepo = makeMockUserRepo();
  });

  const run = (input?: Partial<SubmitLineupInput>) =>
    submitLineup(fixtureRepo, matchdayRepo, membershipRepo, lineupRepo, userRepo, makeValidInput(input));

  it("creates a new SUBMITTED lineup when none exists", async () => {
    const result = await run();
    expect(lineupRepo.submitNew).toHaveBeenCalledWith(
      expect.objectContaining({ fixtureId: "fixture-1", teamId: "team-1" }),
      expect.any(Date)
    );
    expect(result.status).toBe("SUBMITTED");
  });

  it("re-submits and updates an existing SUBMITTED lineup", async () => {
    (lineupRepo.findByFixtureAndTeam as MockedFunction<ILineupRepository["findByFixtureAndTeam"]>)
      .mockResolvedValue(makeLineup({ status: "SUBMITTED", version: 2 }));

    await run();

    expect(lineupRepo.reSubmit).toHaveBeenCalledWith(
      "lineup-1", VALID_PAIRS, "user-president", expect.any(Date), 2
    );
    expect(lineupRepo.submitNew).not.toHaveBeenCalled();
  });

  it("throws FixtureNotFoundError when fixture does not exist", async () => {
    (fixtureRepo.findById as MockedFunction<IFixtureRepository["findById"]>).mockResolvedValue(null);
    await expect(run()).rejects.toThrow(FixtureNotFoundError);
    expect(lineupRepo.submitNew).not.toHaveBeenCalled();
  });

  it("throws LineupTeamNotInFixtureError when team is not in the fixture", async () => {
    await expect(run({ teamId: "unrelated-team" })).rejects.toThrow(LineupTeamNotInFixtureError);
    expect(lineupRepo.submitNew).not.toHaveBeenCalled();
  });

  it("throws LineupDeadlinePassedError when lineup deadline has passed", async () => {
    (matchdayRepo.findById as MockedFunction<IMatchdayRepository["findById"]>)
      .mockResolvedValue(makeMatchday({ lineupDeadlineAt: PAST }));
    await expect(run()).rejects.toThrow(LineupDeadlinePassedError);
    expect(lineupRepo.submitNew).not.toHaveBeenCalled();
  });

  it("throws LineupInvalidPairsError when pairs have duplicate player within same pair", async () => {
    const badPairs: PairInput[] = [
      { pairType: "PAIR_ONE", playerOneId: "p1", playerTwoId: "p1" }, // duplicate!
      { pairType: "PAIR_TWO", playerOneId: "p3", playerTwoId: "p4" },
    ];
    await expect(run({ pairs: badPairs })).rejects.toThrow(LineupInvalidPairsError);
    expect(lineupRepo.submitNew).not.toHaveBeenCalled();
  });

  it("throws LineupInvalidPairsError when duplicate pair type is provided", async () => {
    const badPairs: PairInput[] = [
      { pairType: "PAIR_ONE", playerOneId: "p1", playerTwoId: "p2" },
      { pairType: "PAIR_ONE", playerOneId: "p3", playerTwoId: "p4" }, // two PAIR_ONE!
    ];
    await expect(run({ pairs: badPairs })).rejects.toThrow(LineupInvalidPairsError);
  });

  it("throws LineupInvalidPairsError when a player appears in both pairs", async () => {
    const badPairs: PairInput[] = [
      { pairType: "PAIR_ONE", playerOneId: "p1", playerTwoId: "p2" },
      { pairType: "PAIR_TWO", playerOneId: "p1", playerTwoId: "p4" }, // p1 repeated!
    ];
    await expect(run({ pairs: badPairs })).rejects.toThrow(LineupInvalidPairsError);
  });

  it("throws LineupPlayerNotEligibleError when a player has no valid membership", async () => {
    (membershipRepo.findEligibleMembership as MockedFunction<IMembershipRepository["findEligibleMembership"]>)
      .mockImplementation((playerId: string) =>
        playerId === "p1" ? Promise.resolve(null) : Promise.resolve(makeMembership(playerId))
      );
    await expect(run()).rejects.toThrow(LineupPlayerNotEligibleError);
    expect(lineupRepo.submitNew).not.toHaveBeenCalled();
  });

  it("throws LineupAlreadyLockedError when the existing lineup is LOCKED", async () => {
    (lineupRepo.findByFixtureAndTeam as MockedFunction<ILineupRepository["findByFixtureAndTeam"]>)
      .mockResolvedValue(makeLineup({ status: "LOCKED" }));
    await expect(run()).rejects.toThrow(LineupAlreadyLockedError);
    expect(lineupRepo.submitNew).not.toHaveBeenCalled();
    expect(lineupRepo.reSubmit).not.toHaveBeenCalled();
  });

  it("throws LineupAlreadyLockedError when the existing lineup is PUBLISHED", async () => {
    (lineupRepo.findByFixtureAndTeam as MockedFunction<ILineupRepository["findByFixtureAndTeam"]>)
      .mockResolvedValue(makeLineup({ status: "PUBLISHED" }));
    await expect(run()).rejects.toThrow(LineupAlreadyLockedError);
  });
});
