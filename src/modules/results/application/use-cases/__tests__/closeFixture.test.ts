import { describe, it, expect, vi, beforeEach } from "vitest";
import type { MockedFunction } from "vitest";
import { closeFixture, type CloseFixtureInput } from "../closeFixture";
import type { IFixtureRepository } from "../../../../fixtures/infrastructure/repositories/fixtureRepository";
import type { IPairMatchRepository } from "../../../infrastructure/repositories/pairMatchRepository";
import type { IUserRepository } from "../../../../users/infrastructure/repositories/userRepository";
import type { Fixture } from "../../../../fixtures/domain/fixture";
import type { PairMatch } from "../../../domain/pairMatch";
import {
  FixtureNotPlayableError,
  FixtureNotReadyToCloseError,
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

function makePlayedFixture(): Fixture {
  return makeFixture({
    status: "PLAYED", homePointsAwarded: 3, awayPointsAwarded: 2,
    winnerTeamId: "team-1", loserTeamId: "team-2", playedAt: NOW,
  });
}

function makePairMatch(pairType: "PAIR_ONE" | "PAIR_TWO", winnerTeamId: string): PairMatch {
  const pointsValue = pairType === "PAIR_ONE" ? 3 : 2;
  return {
    id: `pm-${pairType}`, fixtureId: "fixture-1", pairType,
    homeLineupPairId: `pair-${pairType}-h`, awayLineupPairId: `pair-${pairType}-a`,
    pointsValue, status: "PLAYED",
    homeSetsWon: winnerTeamId === "team-1" ? 2 : 0,
    awaySetsWon: winnerTeamId === "team-2" ? 2 : 0,
    homeGamesWon: 12, awayGamesWon: 4,
    winnerTeamId, loserTeamId: winnerTeamId === "team-1" ? "team-2" : "team-1",
    createdAt: NOW, updatedAt: NOW,
  };
}

function makeMockFixtureRepo(): IFixtureRepository {
  return {
    create: vi.fn(), findById: vi.fn().mockResolvedValue(makeFixture()),
    findAllByMatchday: vi.fn().mockResolvedValue([]),
    findByTeamsInMatchday: vi.fn().mockResolvedValue(null),
    findAllPlayedBySeason: vi.fn().mockResolvedValue([]),
    markAsPlayed: vi.fn().mockResolvedValue(makePlayedFixture()),
  };
}

function makeMockPairMatchRepo(pairMatches?: PairMatch[]): IPairMatchRepository {
  const defaultPairs = [
    makePairMatch("PAIR_ONE", "team-1"),
    makePairMatch("PAIR_TWO", "team-1"),
  ];
  return {
    upsert: vi.fn(),
    findByFixtureAndPairType: vi.fn().mockResolvedValue(null),
    findAllByFixture: vi.fn().mockResolvedValue(pairMatches ?? defaultPairs),
    findAllByFixtureIds: vi.fn().mockResolvedValue([]),
  };
}

function makeMockUserRepo() {
  return { findById: vi.fn().mockResolvedValue({ id: "user-admin" }) } as unknown as IUserRepository;
}

function makeValidInput(overrides: Partial<CloseFixtureInput> = {}): CloseFixtureInput {
  return { fixtureId: "fixture-1", closedByUserId: "user-admin", ...overrides };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("closeFixture", () => {
  let fixtureRepo: IFixtureRepository;
  let pairMatchRepo: IPairMatchRepository;
  let userRepo: IUserRepository;

  beforeEach(() => {
    fixtureRepo = makeMockFixtureRepo();
    pairMatchRepo = makeMockPairMatchRepo();
    userRepo = makeMockUserRepo();
  });

  const run = (input?: Partial<CloseFixtureInput>) =>
    closeFixture(fixtureRepo, pairMatchRepo, userRepo, makeValidInput(input));

  it("closes fixture and awards points correctly when home wins both pairs", async () => {
    const result = await run();
    expect(fixtureRepo.markAsPlayed).toHaveBeenCalledWith(
      "fixture-1",
      expect.objectContaining({
        homePointsAwarded: 5, awayPointsAwarded: 0,
        winnerTeamId: "team-1", loserTeamId: "team-2",
      }),
      1
    );
    expect(result.status).toBe("PLAYED");
  });

  it("awards split points correctly when each team wins one pair", async () => {
    pairMatchRepo = makeMockPairMatchRepo([
      makePairMatch("PAIR_ONE", "team-1"), // home wins 3 pts
      makePairMatch("PAIR_TWO", "team-2"), // away wins 2 pts
    ]);
    await run();
    expect(fixtureRepo.markAsPlayed).toHaveBeenCalledWith(
      "fixture-1",
      expect.objectContaining({ homePointsAwarded: 3, awayPointsAwarded: 2 }),
      1
    );
  });

  it("throws FixtureNotFoundError when fixture does not exist", async () => {
    (fixtureRepo.findById as MockedFunction<IFixtureRepository["findById"]>).mockResolvedValue(null);
    await expect(run()).rejects.toThrow(FixtureNotFoundError);
    expect(fixtureRepo.markAsPlayed).not.toHaveBeenCalled();
  });

  it("throws FixtureNotPlayableError when fixture is already PLAYED", async () => {
    (fixtureRepo.findById as MockedFunction<IFixtureRepository["findById"]>)
      .mockResolvedValue(makeFixture({ status: "PLAYED" }));
    await expect(run()).rejects.toThrow(FixtureNotPlayableError);
    expect(fixtureRepo.markAsPlayed).not.toHaveBeenCalled();
  });

  it("throws UserNotFoundError when user does not exist", async () => {
    (userRepo.findById as MockedFunction<IUserRepository["findById"]>).mockResolvedValue(null);
    await expect(run()).rejects.toThrow(UserNotFoundError);
    expect(fixtureRepo.markAsPlayed).not.toHaveBeenCalled();
  });

  it("throws FixtureNotReadyToCloseError when only one pair match is PLAYED", async () => {
    pairMatchRepo = makeMockPairMatchRepo([makePairMatch("PAIR_ONE", "team-1")]);
    await expect(run()).rejects.toThrow(FixtureNotReadyToCloseError);
    expect(fixtureRepo.markAsPlayed).not.toHaveBeenCalled();
  });

  it("throws FixtureNotReadyToCloseError when no pair matches exist", async () => {
    pairMatchRepo = makeMockPairMatchRepo([]);
    await expect(run()).rejects.toThrow(FixtureNotReadyToCloseError);
  });
});
