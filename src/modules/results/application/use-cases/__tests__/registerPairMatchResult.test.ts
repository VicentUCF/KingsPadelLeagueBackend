import { describe, it, expect, vi, beforeEach } from "vitest";
import type { MockedFunction } from "vitest";
import { registerPairMatchResult, type RegisterPairMatchResultInput } from "../registerPairMatchResult";
import type { IFixtureRepository } from "../../../../fixtures/infrastructure/repositories/fixtureRepository";
import type { ILineupRepository } from "../../../../lineups/infrastructure/repositories/lineupRepository";
import type { IPairMatchRepository } from "../../../infrastructure/repositories/pairMatchRepository";
import type { IUserRepository } from "../../../../users/infrastructure/repositories/userRepository";
import type { Fixture } from "../../../../fixtures/domain/fixture";
import type { Lineup } from "../../../../lineups/domain/lineup";
import type { PairMatch } from "../../../domain/pairMatch";
import {
  FixtureNotPlayableError,
  LineupsNotPublishedError,
} from "../../../domain/errors/resultErrors";
import { FixtureNotFoundError } from "../../../../fixtures/domain/errors/fixtureErrors";
import { UserNotFoundError } from "../../../../users/domain/errors/userErrors";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const NOW = new Date();
const FUTURE = new Date(Date.now() + 3_600_000);

function makeFixture(overrides: Partial<Fixture> = {}): Fixture {
  return {
    id: "fixture-1", seasonId: "season-1", matchdayId: "matchday-1",
    stage: "REGULAR", homeTeamId: "team-1", awayTeamId: "team-2",
    scheduledAt: FUTURE, playedAt: null, status: "IN_PROGRESS",
    homePointsAwarded: null, awayPointsAwarded: null,
    winnerTeamId: null, loserTeamId: null,
    isForfeit: false, forfeitReason: null, version: 1,
    createdAt: NOW, updatedAt: NOW, canceledAt: null,
    ...overrides,
  };
}

function makeLineup(teamId: string, overrides: Partial<Lineup> = {}): Lineup {
  return {
    id: `lineup-${teamId}`, fixtureId: "fixture-1", teamId,
    submittedByUserId: "user-1", lastModifiedByUserId: null,
    submittedAt: NOW, lockedAt: NOW, publishedAt: NOW,
    status: "PUBLISHED", isAdminOverride: false, overrideReason: null,
    version: 1, createdAt: NOW, updatedAt: NOW,
    pairs: [
      { id: `pair-1-${teamId}`, lineupId: `lineup-${teamId}`, pairType: "PAIR_ONE", playerOneId: "p1", playerTwoId: "p2", createdAt: NOW, updatedAt: NOW },
      { id: `pair-2-${teamId}`, lineupId: `lineup-${teamId}`, pairType: "PAIR_TWO", playerOneId: "p3", playerTwoId: "p4", createdAt: NOW, updatedAt: NOW },
    ],
    ...overrides,
  };
}

function makePairMatch(overrides: Partial<PairMatch> = {}): PairMatch {
  return {
    id: "pm-1", fixtureId: "fixture-1", pairType: "PAIR_ONE",
    homeLineupPairId: "pair-1-team-1", awayLineupPairId: "pair-1-team-2",
    pointsValue: 3, status: "PLAYED",
    homeSetsWon: 2, awaySetsWon: 0,
    homeGamesWon: 12, awayGamesWon: 4,
    winnerTeamId: "team-1", loserTeamId: "team-2",
    createdAt: NOW, updatedAt: NOW,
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

function makeMockLineupRepo(): ILineupRepository {
  return {
    submitNew: vi.fn(), reSubmit: vi.fn(), lock: vi.fn(), publish: vi.fn(), forceChange: vi.fn(),
    findById: vi.fn().mockResolvedValue(null),
    findByFixtureAndTeam: vi.fn().mockImplementation((_fixtureId: string, teamId: string) =>
      Promise.resolve(makeLineup(teamId))
    ),
    findAllByFixture: vi.fn().mockResolvedValue([]),
  };
}

function makeMockPairMatchRepo(): IPairMatchRepository {
  return {
    upsert: vi.fn().mockResolvedValue(makePairMatch()),
    findByFixtureAndPairType: vi.fn().mockResolvedValue(null),
    findAllByFixture: vi.fn().mockResolvedValue([]),
    findAllByFixtureIds: vi.fn().mockResolvedValue([]),
  };
}

function makeMockUserRepo() {
  return { findById: vi.fn().mockResolvedValue({ id: "user-admin" }) } as unknown as IUserRepository;
}

function makeValidInput(overrides: Partial<RegisterPairMatchResultInput> = {}): RegisterPairMatchResultInput {
  return {
    fixtureId: "fixture-1", pairType: "PAIR_ONE",
    homeSetsWon: 2, awaySetsWon: 0, homeGamesWon: 12, awayGamesWon: 4,
    registeredByUserId: "user-admin",
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("registerPairMatchResult", () => {
  let fixtureRepo: IFixtureRepository;
  let lineupRepo: ILineupRepository;
  let pairMatchRepo: IPairMatchRepository;
  let userRepo: IUserRepository;

  beforeEach(() => {
    fixtureRepo = makeMockFixtureRepo();
    lineupRepo = makeMockLineupRepo();
    pairMatchRepo = makeMockPairMatchRepo();
    userRepo = makeMockUserRepo();
  });

  const run = (input?: Partial<RegisterPairMatchResultInput>) =>
    registerPairMatchResult(fixtureRepo, lineupRepo, pairMatchRepo, userRepo, makeValidInput(input));

  it("records a pair match result with home team winning", async () => {
    const result = await run({ homeSetsWon: 2, awaySetsWon: 0 });
    expect(pairMatchRepo.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        fixtureId: "fixture-1", pairType: "PAIR_ONE",
        homeSetsWon: 2, awaySetsWon: 0,
        winnerTeamId: "team-1", loserTeamId: "team-2",
        pointsValue: 3,
      })
    );
    expect(result.status).toBe("PLAYED");
  });

  it("records a pair match result with away team winning", async () => {
    await run({ homeSetsWon: 0, awaySetsWon: 2 });
    expect(pairMatchRepo.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ winnerTeamId: "team-2", loserTeamId: "team-1" })
    );
  });

  it("assigns correct pointsValue for PAIR_TWO", async () => {
    await run({ pairType: "PAIR_TWO" });
    expect(pairMatchRepo.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ pairType: "PAIR_TWO", pointsValue: 2 })
    );
  });

  it("throws FixtureNotFoundError when fixture does not exist", async () => {
    (fixtureRepo.findById as MockedFunction<IFixtureRepository["findById"]>).mockResolvedValue(null);
    await expect(run()).rejects.toThrow(FixtureNotFoundError);
    expect(pairMatchRepo.upsert).not.toHaveBeenCalled();
  });

  it("throws FixtureNotPlayableError when fixture is PLAYED", async () => {
    (fixtureRepo.findById as MockedFunction<IFixtureRepository["findById"]>)
      .mockResolvedValue(makeFixture({ status: "PLAYED" }));
    await expect(run()).rejects.toThrow(FixtureNotPlayableError);
    expect(pairMatchRepo.upsert).not.toHaveBeenCalled();
  });

  it("throws FixtureNotPlayableError when fixture is CANCELED", async () => {
    (fixtureRepo.findById as MockedFunction<IFixtureRepository["findById"]>)
      .mockResolvedValue(makeFixture({ status: "CANCELED" }));
    await expect(run()).rejects.toThrow(FixtureNotPlayableError);
  });

  it("throws UserNotFoundError when user does not exist", async () => {
    (userRepo.findById as MockedFunction<IUserRepository["findById"]>).mockResolvedValue(null);
    await expect(run()).rejects.toThrow(UserNotFoundError);
    expect(pairMatchRepo.upsert).not.toHaveBeenCalled();
  });

  it("throws LineupsNotPublishedError when home lineup is not PUBLISHED", async () => {
    (lineupRepo.findByFixtureAndTeam as MockedFunction<ILineupRepository["findByFixtureAndTeam"]>)
      .mockImplementation((_fixtureId: string, teamId: string) =>
        Promise.resolve(makeLineup(teamId, { status: teamId === "team-1" ? "LOCKED" : "PUBLISHED" }))
      );
    await expect(run()).rejects.toThrow(LineupsNotPublishedError);
    expect(pairMatchRepo.upsert).not.toHaveBeenCalled();
  });

  it("throws LineupsNotPublishedError when away lineup is missing", async () => {
    (lineupRepo.findByFixtureAndTeam as MockedFunction<ILineupRepository["findByFixtureAndTeam"]>)
      .mockImplementation((_fixtureId: string, teamId: string) =>
        Promise.resolve(teamId === "team-1" ? makeLineup(teamId) : null)
      );
    await expect(run()).rejects.toThrow(LineupsNotPublishedError);
  });
});
