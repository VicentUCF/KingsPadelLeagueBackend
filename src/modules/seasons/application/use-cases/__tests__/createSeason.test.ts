import { describe, it, expect, vi, beforeEach } from "vitest";
import type { MockedFunction } from "vitest";
import { createSeason, type CreateSeasonInput } from "../createSeason";
import type { ISeasonRepository } from "../../../infrastructure/repositories/seasonRepository";
import type { Season } from "../../../domain/season";
import {
  SeasonSlugAlreadyExistsError,
} from "../../../domain/errors/seasonErrors";
import { AppError } from "../../../../../shared/errors/AppError";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeSeason(overrides: Partial<Season> = {}): Season {
  return {
    id: "season-1",
    name: "Season 2025",
    slug: "season-2025",
    year: 2025,
    status: "DRAFT",
    startsAt: new Date("2025-01-01T00:00:00.000Z"),
    endsAt: null,
    version: 1,
    createdAt: new Date("2025-01-01T00:00:00.000Z"),
    updatedAt: new Date("2025-01-01T00:00:00.000Z"),
    archivedAt: null,
    ...overrides,
  };
}

function makeValidInput(overrides: Partial<CreateSeasonInput> = {}): CreateSeasonInput {
  return {
    name: "Season 2025",
    slug: "season-2025",
    year: 2025,
    startsAt: new Date("2025-01-15T00:00:00.000Z"),
    ...overrides,
  };
}

function makeMockRepo(
  overrides: Partial<{ [K in keyof ISeasonRepository]: MockedFunction<ISeasonRepository[K]> }> = {}
): ISeasonRepository {
  return {
    create: vi.fn().mockResolvedValue(makeSeason()),
    findById: vi.fn().mockResolvedValue(null),
    findBySlug: vi.fn().mockResolvedValue(null),
    findActive: vi.fn().mockResolvedValue(null),
    findAll: vi.fn().mockResolvedValue([]),
    activateWithOptimisticLock: vi.fn(),
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("createSeason", () => {
  let repo: ISeasonRepository;

  beforeEach(() => {
    repo = makeMockRepo();
  });

  it("creates a season and delegates DRAFT status to the repository", async () => {
    const input = makeValidInput();
    const expectedSeason = makeSeason();
    (repo.create as MockedFunction<ISeasonRepository["create"]>).mockResolvedValue(expectedSeason);

    const result = await createSeason(repo, input);

    expect(repo.findBySlug).toHaveBeenCalledWith(input.slug);
    expect(repo.create).toHaveBeenCalledWith({
      name: input.name,
      slug: input.slug,
      year: input.year,
      startsAt: input.startsAt,
      endsAt: undefined,
    });
    expect(result.status).toBe("DRAFT");
  });

  it("throws SeasonSlugAlreadyExistsError when slug is already taken", async () => {
    (repo.findBySlug as MockedFunction<ISeasonRepository["findBySlug"]>)
      .mockResolvedValue(makeSeason());

    await expect(createSeason(repo, makeValidInput())).rejects.toThrow(
      SeasonSlugAlreadyExistsError
    );
    expect(repo.create).not.toHaveBeenCalled();
  });

  it("throws SEASON_INVALID_DATES when startsAt is equal to endsAt", async () => {
    const date = new Date("2025-06-01T00:00:00.000Z");
    const input = makeValidInput({ startsAt: date, endsAt: date });

    const error = await createSeason(repo, input).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).code).toBe("SEASON_INVALID_DATES");
    expect((error as AppError).statusCode).toBe(422);
  });

  it("throws SEASON_INVALID_DATES when startsAt is after endsAt", async () => {
    const input = makeValidInput({
      startsAt: new Date("2025-06-01T00:00:00.000Z"),
      endsAt: new Date("2025-01-01T00:00:00.000Z"),
    });

    const error = await createSeason(repo, input).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).code).toBe("SEASON_INVALID_DATES");
  });

  it("throws SEASON_INVALID_YEAR when year does not match startsAt year", async () => {
    const input = makeValidInput({
      year: 2025,
      startsAt: new Date("2026-01-15T00:00:00.000Z"),
    });

    const error = await createSeason(repo, input).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).code).toBe("SEASON_INVALID_YEAR");
    expect((error as AppError).statusCode).toBe(422);
  });
});
