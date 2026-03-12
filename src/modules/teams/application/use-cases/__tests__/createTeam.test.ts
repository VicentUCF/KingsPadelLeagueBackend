import { describe, it, expect, vi, beforeEach } from "vitest";
import type { MockedFunction } from "vitest";
import { createTeam, type CreateTeamInput } from "../createTeam";
import type { ISeasonRepository } from "../../../../seasons/infrastructure/repositories/seasonRepository";
import type { ITeamRepository } from "../../../infrastructure/repositories/teamRepository";
import type { Season } from "../../../../seasons/domain/season";
import type { Team } from "../../../domain/team";
import {
  TeamNameAlreadyExistsError,
  TeamSeasonArchivedError,
  TeamSlugAlreadyExistsError,
} from "../../../domain/errors/teamErrors";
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

function makeTeam(overrides: Partial<Team> = {}): Team {
  return {
    id: "team-1",
    seasonId: "season-1",
    name: "Los Cracks",
    slug: "los-cracks",
    shortName: "LCK",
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

function makeValidInput(overrides: Partial<CreateTeamInput> = {}): CreateTeamInput {
  return {
    seasonId: "season-1",
    name: "Los Cracks",
    slug: "los-cracks",
    shortName: "LCK",
    ...overrides,
  };
}

function makeMockSeasonRepo(
  overrides: Partial<{ [K in keyof ISeasonRepository]: MockedFunction<ISeasonRepository[K]> }> = {}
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

function makeMockTeamRepo(
  overrides: Partial<{ [K in keyof ITeamRepository]: MockedFunction<ITeamRepository[K]> }> = {}
): ITeamRepository {
  return {
    create: vi.fn().mockResolvedValue(makeTeam()),
    findById: vi.fn().mockResolvedValue(null),
    findByNameAndSeason: vi.fn().mockResolvedValue(null),
    findBySlugAndSeason: vi.fn().mockResolvedValue(null),
    findAllBySeason: vi.fn().mockResolvedValue([]),
    findAll: vi.fn().mockResolvedValue([]),
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("createTeam", () => {
  let seasonRepo: ISeasonRepository;
  let teamRepo: ITeamRepository;

  beforeEach(() => {
    seasonRepo = makeMockSeasonRepo();
    teamRepo = makeMockTeamRepo();
  });

  it("creates a team when all rules pass", async () => {
    const input = makeValidInput();
    const expectedTeam = makeTeam();
    (teamRepo.create as MockedFunction<ITeamRepository["create"]>).mockResolvedValue(expectedTeam);

    const result = await createTeam(seasonRepo, teamRepo, input);

    expect(seasonRepo.findById).toHaveBeenCalledWith(input.seasonId);
    expect(teamRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ name: input.name, slug: input.slug })
    );
    expect(result.name).toBe(input.name);
  });

  it("throws SeasonNotFoundError when season does not exist", async () => {
    (seasonRepo.findById as MockedFunction<ISeasonRepository["findById"]>)
      .mockResolvedValue(null);

    await expect(createTeam(seasonRepo, teamRepo, makeValidInput())).rejects.toThrow(
      SeasonNotFoundError
    );
    expect(teamRepo.create).not.toHaveBeenCalled();
  });

  it("throws TeamSeasonArchivedError when season is ARCHIVED", async () => {
    (seasonRepo.findById as MockedFunction<ISeasonRepository["findById"]>)
      .mockResolvedValue(makeSeason({ status: "ARCHIVED" }));

    await expect(createTeam(seasonRepo, teamRepo, makeValidInput())).rejects.toThrow(
      TeamSeasonArchivedError
    );
    expect(teamRepo.create).not.toHaveBeenCalled();
  });

  it("throws TeamNameAlreadyExistsError when name is taken in the season", async () => {
    (teamRepo.findByNameAndSeason as MockedFunction<ITeamRepository["findByNameAndSeason"]>)
      .mockResolvedValue(makeTeam());

    await expect(createTeam(seasonRepo, teamRepo, makeValidInput())).rejects.toThrow(
      TeamNameAlreadyExistsError
    );
    expect(teamRepo.create).not.toHaveBeenCalled();
  });

  it("throws TeamSlugAlreadyExistsError when slug is taken in the season", async () => {
    (teamRepo.findBySlugAndSeason as MockedFunction<ITeamRepository["findBySlugAndSeason"]>)
      .mockResolvedValue(makeTeam());

    await expect(createTeam(seasonRepo, teamRepo, makeValidInput())).rejects.toThrow(
      TeamSlugAlreadyExistsError
    );
    expect(teamRepo.create).not.toHaveBeenCalled();
  });
});
