import { describe, it, expect, vi, beforeEach } from "vitest";
import type { MockedFunction } from "vitest";
import { createFixture, type CreateFixtureInput } from "../createFixture";
import type { IMatchdayRepository } from "../../../../matchdays/infrastructure/repositories/matchdayRepository";
import type { ITeamRepository } from "../../../../teams/infrastructure/repositories/teamRepository";
import type { IFixtureRepository } from "../../../infrastructure/repositories/fixtureRepository";
import type { Matchday } from "../../../../matchdays/domain/matchday";
import type { Team } from "../../../../teams/domain/team";
import type { Fixture } from "../../../domain/fixture";
import {
  FixtureAlreadyExistsError,
  FixtureMatchdayNotInDraftError,
  FixtureTeamNotInSeasonError,
  FixtureTeamsMustBeDifferentError,
} from "../../../domain/errors/fixtureErrors";
import { MatchdayNotFoundError } from "../../../../matchdays/domain/errors/matchdayErrors";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeMatchday(overrides: Partial<Matchday> = {}): Matchday {
  return {
    id: "matchday-1",
    seasonId: "season-1",
    number: 1,
    stage: "REGULAR",
    name: "Jornada 1",
    description: null,
    lineupDeadlineAt: new Date("2025-03-01T10:00:00.000Z"),
    lineupsPublishAt: new Date("2025-03-01T12:00:00.000Z"),
    scheduledDate: new Date("2025-03-01T18:00:00.000Z"),
    status: "DRAFT",
    createdAt: new Date("2025-01-01T00:00:00.000Z"),
    updatedAt: new Date("2025-01-01T00:00:00.000Z"),
    closedAt: null,
    ...overrides,
  };
}

function makeTeam(id: string, overrides: Partial<Team> = {}): Team {
  return {
    id,
    seasonId: "season-1",
    name: `Team ${id}`,
    slug: `team-${id}`,
    shortName: id.slice(0, 3).toUpperCase(),
    description: null,
    logoUrl: null,
    primaryColor: null,
    secondaryColor: null,
    isActive: true,
    version: 1,
    createdAt: new Date("2025-01-01T00:00:00.000Z"),
    updatedAt: new Date("2025-01-01T00:00:00.000Z"),
    archivedAt: null,
    ...overrides,
  };
}

function makeFixture(overrides: Partial<Fixture> = {}): Fixture {
  return {
    id: "fixture-1",
    seasonId: "season-1",
    matchdayId: "matchday-1",
    stage: "REGULAR",
    homeTeamId: "team-a",
    awayTeamId: "team-b",
    scheduledAt: new Date("2025-03-01T18:00:00.000Z"),
    playedAt: null,
    status: "SCHEDULED",
    homePointsAwarded: null,
    awayPointsAwarded: null,
    winnerTeamId: null,
    loserTeamId: null,
    isForfeit: false,
    forfeitReason: null,
    version: 1,
    createdAt: new Date("2025-01-01T00:00:00.000Z"),
    updatedAt: new Date("2025-01-01T00:00:00.000Z"),
    canceledAt: null,
    ...overrides,
  };
}

function makeValidInput(
  overrides: Partial<CreateFixtureInput> = {}
): CreateFixtureInput {
  return {
    matchdayId: "matchday-1",
    homeTeamId: "team-a",
    awayTeamId: "team-b",
    scheduledAt: new Date("2025-03-01T18:00:00.000Z"),
    ...overrides,
  };
}

function makeMockMatchdayRepo(
  overrides: Partial<{
    [K in keyof IMatchdayRepository]: MockedFunction<IMatchdayRepository[K]>;
  }> = {}
): IMatchdayRepository {
  return {
    create: vi.fn(),
    findById: vi.fn().mockResolvedValue(makeMatchday()),
    findAllBySeason: vi.fn().mockResolvedValue([]),
    findByNumberStageAndSeason: vi.fn().mockResolvedValue(null),
    ...overrides,
  };
}

function makeMockTeamRepo(
  overrides: Partial<{
    [K in keyof ITeamRepository]: MockedFunction<ITeamRepository[K]>;
  }> = {}
): ITeamRepository {
  return {
    create: vi.fn(),
    findById: vi.fn().mockImplementation((id: string) =>
      Promise.resolve(makeTeam(id))
    ),
    findByNameAndSeason: vi.fn().mockResolvedValue(null),
    findBySlugAndSeason: vi.fn().mockResolvedValue(null),
    findAllBySeason: vi.fn().mockResolvedValue([]),
    findAll: vi.fn().mockResolvedValue([]),
    ...overrides,
  };
}

function makeMockFixtureRepo(
  overrides: Partial<{
    [K in keyof IFixtureRepository]: MockedFunction<IFixtureRepository[K]>;
  }> = {}
): IFixtureRepository {
  return {
    create: vi.fn().mockResolvedValue(makeFixture()),
    findById: vi.fn().mockResolvedValue(null),
    findAllByMatchday: vi.fn().mockResolvedValue([]),
    findByTeamsInMatchday: vi.fn().mockResolvedValue(null),
    findAllPlayedBySeason: vi.fn().mockResolvedValue([]),
    markAsPlayed: vi.fn(),
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("createFixture", () => {
  let matchdayRepo: IMatchdayRepository;
  let teamRepo: ITeamRepository;
  let fixtureRepo: IFixtureRepository;

  beforeEach(() => {
    matchdayRepo = makeMockMatchdayRepo();
    teamRepo = makeMockTeamRepo();
    fixtureRepo = makeMockFixtureRepo();
  });

  it("creates a fixture in SCHEDULED status when all rules pass", async () => {
    const result = await createFixture(
      matchdayRepo,
      teamRepo,
      fixtureRepo,
      makeValidInput()
    );

    expect(matchdayRepo.findById).toHaveBeenCalledWith("matchday-1");
    expect(fixtureRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        matchdayId: "matchday-1",
        homeTeamId: "team-a",
        awayTeamId: "team-b",
        seasonId: "season-1",
        stage: "REGULAR",
      })
    );
    expect(result.status).toBe("SCHEDULED");
  });

  it("derives seasonId and stage from the matchday", async () => {
    await createFixture(matchdayRepo, teamRepo, fixtureRepo, makeValidInput());

    expect(fixtureRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ seasonId: "season-1", stage: "REGULAR" })
    );
  });

  it("throws MatchdayNotFoundError when matchday does not exist", async () => {
    (
      matchdayRepo.findById as MockedFunction<IMatchdayRepository["findById"]>
    ).mockResolvedValue(null);

    await expect(
      createFixture(matchdayRepo, teamRepo, fixtureRepo, makeValidInput())
    ).rejects.toThrow(MatchdayNotFoundError);
    expect(fixtureRepo.create).not.toHaveBeenCalled();
  });

  it("throws FixtureMatchdayNotInDraftError when matchday is not DRAFT", async () => {
    (
      matchdayRepo.findById as MockedFunction<IMatchdayRepository["findById"]>
    ).mockResolvedValue(makeMatchday({ status: "OPEN" }));

    await expect(
      createFixture(matchdayRepo, teamRepo, fixtureRepo, makeValidInput())
    ).rejects.toThrow(FixtureMatchdayNotInDraftError);
    expect(fixtureRepo.create).not.toHaveBeenCalled();
  });

  it("throws FixtureTeamsMustBeDifferentError when homeTeamId equals awayTeamId", async () => {
    await expect(
      createFixture(
        matchdayRepo,
        teamRepo,
        fixtureRepo,
        makeValidInput({ homeTeamId: "team-a", awayTeamId: "team-a" })
      )
    ).rejects.toThrow(FixtureTeamsMustBeDifferentError);
    expect(fixtureRepo.create).not.toHaveBeenCalled();
  });

  it("throws FixtureTeamNotInSeasonError when homeTeam belongs to a different season", async () => {
    (
      teamRepo.findById as MockedFunction<ITeamRepository["findById"]>
    ).mockImplementation((id: string) =>
      Promise.resolve(
        makeTeam(id, { seasonId: id === "team-a" ? "other-season" : "season-1" })
      )
    );

    await expect(
      createFixture(matchdayRepo, teamRepo, fixtureRepo, makeValidInput())
    ).rejects.toThrow(FixtureTeamNotInSeasonError);
    expect(fixtureRepo.create).not.toHaveBeenCalled();
  });

  it("throws FixtureTeamNotInSeasonError when awayTeam does not exist", async () => {
    (
      teamRepo.findById as MockedFunction<ITeamRepository["findById"]>
    ).mockImplementation((id: string) =>
      id === "team-b" ? Promise.resolve(null) : Promise.resolve(makeTeam(id))
    );

    await expect(
      createFixture(matchdayRepo, teamRepo, fixtureRepo, makeValidInput())
    ).rejects.toThrow(FixtureTeamNotInSeasonError);
    expect(fixtureRepo.create).not.toHaveBeenCalled();
  });

  it("throws FixtureAlreadyExistsError when a fixture between these teams already exists", async () => {
    (
      fixtureRepo.findByTeamsInMatchday as MockedFunction<
        IFixtureRepository["findByTeamsInMatchday"]
      >
    ).mockResolvedValue(makeFixture());

    await expect(
      createFixture(matchdayRepo, teamRepo, fixtureRepo, makeValidInput())
    ).rejects.toThrow(FixtureAlreadyExistsError);
    expect(fixtureRepo.create).not.toHaveBeenCalled();
  });
});
