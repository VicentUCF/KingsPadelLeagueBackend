import { describe, it, expect, vi, beforeEach } from "vitest";
import type { MockedFunction } from "vitest";
import { createMatchday, type CreateMatchdayInput } from "../createMatchday";
import type { ISeasonRepository } from "../../../../seasons/infrastructure/repositories/seasonRepository";
import type { IMatchdayRepository } from "../../../infrastructure/repositories/matchdayRepository";
import type { Season } from "../../../../seasons/domain/season";
import type { Matchday } from "../../../domain/matchday";
import {
  MatchdayInvalidDatesError,
  MatchdayNumberAlreadyExistsError,
  MatchdaySeasonArchivedError,
} from "../../../domain/errors/matchdayErrors";
import { SeasonNotFoundError } from "../../../../seasons/domain/errors/seasonErrors";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeSeason(overrides: Partial<Season> = {}): Season {
  return {
    id: "season-1",
    name: "Season 2025",
    slug: "season-2025",
    year: 2025,
    status: "ACTIVE",
    startsAt: new Date("2025-01-01T00:00:00.000Z"),
    endsAt: null,
    version: 1,
    createdAt: new Date("2025-01-01T00:00:00.000Z"),
    updatedAt: new Date("2025-01-01T00:00:00.000Z"),
    archivedAt: null,
    ...overrides,
  };
}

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

function makeValidInput(
  overrides: Partial<CreateMatchdayInput> = {}
): CreateMatchdayInput {
  return {
    seasonId: "season-1",
    number: 1,
    stage: "REGULAR",
    name: "Jornada 1",
    lineupDeadlineAt: new Date("2025-03-01T10:00:00.000Z"),
    lineupsPublishAt: new Date("2025-03-01T12:00:00.000Z"),
    scheduledDate: new Date("2025-03-01T18:00:00.000Z"),
    ...overrides,
  };
}

function makeMockSeasonRepo(
  overrides: Partial<{
    [K in keyof ISeasonRepository]: MockedFunction<ISeasonRepository[K]>;
  }> = {}
): ISeasonRepository {
  return {
    create: vi.fn(),
    findById: vi.fn().mockResolvedValue(makeSeason()),
    findBySlug: vi.fn().mockResolvedValue(null),
    findActive: vi.fn().mockResolvedValue(null),
    findAll: vi.fn().mockResolvedValue([]),
    activateWithOptimisticLock: vi.fn(),
    ...overrides,
  };
}

function makeMockMatchdayRepo(
  overrides: Partial<{
    [K in keyof IMatchdayRepository]: MockedFunction<IMatchdayRepository[K]>;
  }> = {}
): IMatchdayRepository {
  return {
    create: vi.fn().mockResolvedValue(makeMatchday()),
    findById: vi.fn().mockResolvedValue(null),
    findAllBySeason: vi.fn().mockResolvedValue([]),
    findByNumberStageAndSeason: vi.fn().mockResolvedValue(null),
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("createMatchday", () => {
  let seasonRepo: ISeasonRepository;
  let matchdayRepo: IMatchdayRepository;

  beforeEach(() => {
    seasonRepo = makeMockSeasonRepo();
    matchdayRepo = makeMockMatchdayRepo();
  });

  it("creates a matchday in DRAFT when all rules pass", async () => {
    const input = makeValidInput();
    const expected = makeMatchday();
    (
      matchdayRepo.create as MockedFunction<IMatchdayRepository["create"]>
    ).mockResolvedValue(expected);

    const result = await createMatchday(seasonRepo, matchdayRepo, input);

    expect(seasonRepo.findById).toHaveBeenCalledWith("season-1");
    expect(matchdayRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ number: 1, stage: "REGULAR", name: "Jornada 1" })
    );
    expect(result.status).toBe("DRAFT");
    expect(result.number).toBe(1);
  });

  it("throws SeasonNotFoundError when season does not exist", async () => {
    (
      seasonRepo.findById as MockedFunction<ISeasonRepository["findById"]>
    ).mockResolvedValue(null);

    await expect(
      createMatchday(seasonRepo, matchdayRepo, makeValidInput())
    ).rejects.toThrow(SeasonNotFoundError);
    expect(matchdayRepo.create).not.toHaveBeenCalled();
  });

  it("throws MatchdaySeasonArchivedError when season is ARCHIVED", async () => {
    (
      seasonRepo.findById as MockedFunction<ISeasonRepository["findById"]>
    ).mockResolvedValue(makeSeason({ status: "ARCHIVED" }));

    await expect(
      createMatchday(seasonRepo, matchdayRepo, makeValidInput())
    ).rejects.toThrow(MatchdaySeasonArchivedError);
    expect(matchdayRepo.create).not.toHaveBeenCalled();
  });

  it("throws MatchdayInvalidDatesError when lineupDeadlineAt is not before lineupsPublishAt", async () => {
    const input = makeValidInput({
      lineupDeadlineAt: new Date("2025-03-01T13:00:00.000Z"),
      lineupsPublishAt: new Date("2025-03-01T12:00:00.000Z"), // before deadline
    });

    await expect(
      createMatchday(seasonRepo, matchdayRepo, input)
    ).rejects.toThrow(MatchdayInvalidDatesError);
    expect(matchdayRepo.create).not.toHaveBeenCalled();
  });

  it("throws MatchdayInvalidDatesError when lineupsPublishAt is after scheduledDate", async () => {
    const input = makeValidInput({
      lineupsPublishAt: new Date("2025-03-02T00:00:00.000Z"),
      scheduledDate: new Date("2025-03-01T18:00:00.000Z"),
    });

    await expect(
      createMatchday(seasonRepo, matchdayRepo, input)
    ).rejects.toThrow(MatchdayInvalidDatesError);
    expect(matchdayRepo.create).not.toHaveBeenCalled();
  });

  it("throws MatchdayNumberAlreadyExistsError when number+stage already exists in the season", async () => {
    (
      matchdayRepo.findByNumberStageAndSeason as MockedFunction<
        IMatchdayRepository["findByNumberStageAndSeason"]
      >
    ).mockResolvedValue(makeMatchday());

    await expect(
      createMatchday(seasonRepo, matchdayRepo, makeValidInput())
    ).rejects.toThrow(MatchdayNumberAlreadyExistsError);
    expect(matchdayRepo.create).not.toHaveBeenCalled();
  });
});
