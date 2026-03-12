import { describe, it, expect, vi, beforeEach } from "vitest";
import type { MockedFunction } from "vitest";
import { recalculateStandingsSnapshot } from "../recalculateStandingsSnapshot";
import type { IFixtureRepository } from "../../../../fixtures/infrastructure/repositories/fixtureRepository";
import type { IPairMatchRepository } from "../../../infrastructure/repositories/pairMatchRepository";
import type { ISanctionRepository } from "../../../infrastructure/repositories/sanctionRepository";
import type { IStandingsRepository } from "../../../infrastructure/repositories/standingsRepository";
import type { Fixture } from "../../../../fixtures/domain/fixture";
import type { PairMatch } from "../../../domain/pairMatch";
import type { Sanction } from "../../../domain/sanction";
import type { SeasonStandingsSnapshot, UpsertSnapshotData } from "../../../domain/standingsSnapshot";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const NOW = new Date();

function makeFixture(overrides: Partial<Fixture> = {}): Fixture {
  return {
    id: "fixture-1", seasonId: "season-1", matchdayId: "matchday-1",
    stage: "REGULAR", homeTeamId: "team-1", awayTeamId: "team-2",
    scheduledAt: NOW, playedAt: NOW, status: "PLAYED",
    homePointsAwarded: 5, awayPointsAwarded: 0,
    winnerTeamId: "team-1", loserTeamId: "team-2",
    isForfeit: false, forfeitReason: null, version: 1,
    createdAt: NOW, updatedAt: NOW, canceledAt: null,
    ...overrides,
  };
}

function makePairMatch(pairType: "PAIR_ONE" | "PAIR_TWO", winner: "home" | "away"): PairMatch {
  return {
    id: `pm-${pairType}`, fixtureId: "fixture-1", pairType,
    homeLineupPairId: "lp-h", awayLineupPairId: "lp-a",
    pointsValue: pairType === "PAIR_ONE" ? 3 : 2,
    status: "PLAYED",
    homeSetsWon: winner === "home" ? 2 : 0,
    awaySetsWon: winner === "away" ? 2 : 0,
    homeGamesWon: winner === "home" ? 12 : 4,
    awayGamesWon: winner === "home" ? 4 : 12,
    winnerTeamId: winner === "home" ? "team-1" : "team-2",
    loserTeamId: winner === "home" ? "team-2" : "team-1",
    createdAt: NOW, updatedAt: NOW,
  };
}

function makeSnapshot(teamId: string, rank: number): SeasonStandingsSnapshot {
  return {
    id: `snap-${teamId}`, seasonId: "season-1", teamId,
    matchesPlayed: 1, points: rank === 1 ? 5 : 0,
    gameDifference: rank === 1 ? 8 : -8,
    gamesFor: rank === 1 ? 16 : 8, gamesAgainst: rank === 1 ? 8 : 16,
    sanctionsDelta: 0, rank,
    version: 1, recalculatedAt: NOW, createdAt: NOW, updatedAt: NOW,
  };
}

function makeMockFixtureRepo(fixtures?: Fixture[]): IFixtureRepository {
  return {
    create: vi.fn(), findById: vi.fn().mockResolvedValue(null),
    findAllByMatchday: vi.fn().mockResolvedValue([]),
    findByTeamsInMatchday: vi.fn().mockResolvedValue(null),
    findAllPlayedBySeason: vi.fn().mockResolvedValue(fixtures ?? [makeFixture()]),
    markAsPlayed: vi.fn(),
  };
}

function makeMockPairMatchRepo(pairMatches?: PairMatch[]): IPairMatchRepository {
  const defaultPairs = [
    makePairMatch("PAIR_ONE", "home"),
    makePairMatch("PAIR_TWO", "home"),
  ];
  return {
    upsert: vi.fn(),
    findByFixtureAndPairType: vi.fn().mockResolvedValue(null),
    findAllByFixture: vi.fn().mockResolvedValue([]),
    findAllByFixtureIds: vi.fn().mockResolvedValue(pairMatches ?? defaultPairs),
  };
}

function makeMockSanctionRepo(sanctions?: Sanction[]): ISanctionRepository {
  return {
    create: vi.fn(),
    findBySeasonAndDedupeKey: vi.fn().mockResolvedValue(null),
    findAllActiveBySeason: vi.fn().mockResolvedValue(sanctions ?? []),
  };
}

function makeMockStandingsRepo(): IStandingsRepository {
  return {
    upsertAll: vi.fn().mockImplementation((snapshots: UpsertSnapshotData[]) =>
      Promise.resolve(snapshots.map((s, i) => makeSnapshot(s.teamId, s.rank ?? i + 1)))
    ),
    findAllBySeason: vi.fn().mockResolvedValue([]),
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("recalculateStandingsSnapshot", () => {
  let fixtureRepo: IFixtureRepository;
  let pairMatchRepo: IPairMatchRepository;
  let sanctionRepo: ISanctionRepository;
  let standingsRepo: IStandingsRepository;

  beforeEach(() => {
    fixtureRepo = makeMockFixtureRepo();
    pairMatchRepo = makeMockPairMatchRepo();
    sanctionRepo = makeMockSanctionRepo();
    standingsRepo = makeMockStandingsRepo();
  });

  const run = (seasonId = "season-1") =>
    recalculateStandingsSnapshot(fixtureRepo, pairMatchRepo, sanctionRepo, standingsRepo, { seasonId });

  it("computes correct standings when home team wins both pairs (5-0)", async () => {
    await run();
    expect(standingsRepo.upsertAll).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ teamId: "team-1", points: 5, matchesPlayed: 1, rank: 1 }),
        expect.objectContaining({ teamId: "team-2", points: 0, matchesPlayed: 1, rank: 2 }),
      ])
    );
  });

  it("computes correct standings for a 3-2 split result", async () => {
    pairMatchRepo = makeMockPairMatchRepo([
      makePairMatch("PAIR_ONE", "home"), // home gets 3 pts
      makePairMatch("PAIR_TWO", "away"), // away gets 2 pts
    ]);
    fixtureRepo = makeMockFixtureRepo([makeFixture({ homePointsAwarded: 3, awayPointsAwarded: 2 })]);

    await run();
    expect(standingsRepo.upsertAll).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ teamId: "team-1", points: 3 }),
        expect.objectContaining({ teamId: "team-2", points: 2 }),
      ])
    );
  });

  it("returns current standings without recalculating when no PLAYED fixtures", async () => {
    fixtureRepo = makeMockFixtureRepo([]);
    await run();
    expect(standingsRepo.upsertAll).not.toHaveBeenCalled();
    expect(standingsRepo.findAllBySeason).toHaveBeenCalledWith("season-1");
  });

  it("applies sanction delta to effective points for ranking", async () => {
    // team-1 has 5 pts, sanction -6 → effective -1. team-2 has 0 pts → team-2 ranks first
    const sanction: Sanction = {
      id: "s-1", seasonId: "season-1", teamId: "team-1",
      fixtureId: null, matchdayId: null,
      type: "LATE_LINEUP", pointsDelta: -6,
      reason: "Late", dedupeKey: "late-1",
      appliedByUserId: "user-admin", appliedAt: NOW,
      reversedAt: null, reversedByUserId: null, reversalReason: null,
      createdAt: NOW, updatedAt: NOW,
    };
    sanctionRepo = makeMockSanctionRepo([sanction]);

    await run();

    const call = (standingsRepo.upsertAll as MockedFunction<IStandingsRepository["upsertAll"]>).mock.calls[0]![0];
    const team1Snapshot = call.find((s) => s.teamId === "team-1");
    expect(team1Snapshot?.sanctionsDelta).toBe(-6);
    // effective: team-1 = 5 + (-6) = -1 < team-2 = 0 → team-2 is rank 1
    expect(team1Snapshot?.rank).toBe(2);
  });

  it("accumulates game stats from pair matches for gameDifference", async () => {
    await run();
    const call = (standingsRepo.upsertAll as MockedFunction<IStandingsRepository["upsertAll"]>).mock.calls[0]![0];
    const team1 = call.find((s) => s.teamId === "team-1");
    // home wins both pairs: gamesFor = 12+12=24, gamesAgainst = 4+4=8
    expect(team1?.gamesFor).toBe(24);
    expect(team1?.gamesAgainst).toBe(8);
    expect(team1?.gameDifference).toBe(16);
  });
});
