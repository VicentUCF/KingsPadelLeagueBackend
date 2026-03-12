import { describe, it, expect, vi, beforeEach } from "vitest";
import type { MockedFunction } from "vitest";
import { activateSeason } from "../activateSeason";
import type { ISeasonRepository } from "../../../infrastructure/repositories/seasonRepository";
import type { Season } from "../../../domain/season";
import {
  SeasonAlreadyActiveError,
  SeasonInvalidStatusTransitionError,
  SeasonNotFoundError,
} from "../../../domain/errors/seasonErrors";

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

function makeMockRepo(
  overrides: Partial<{ [K in keyof ISeasonRepository]: MockedFunction<ISeasonRepository[K]> }> = {}
): ISeasonRepository {
  return {
    create: vi.fn(),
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

describe("activateSeason", () => {
  let repo: ISeasonRepository;

  beforeEach(() => {
    repo = makeMockRepo();
  });

  it("activates a DRAFT season and calls activateWithOptimisticLock with the correct version", async () => {
    const draftSeason = makeSeason({ id: "season-1", status: "DRAFT", version: 3 });
    const activeSeason = makeSeason({ id: "season-1", status: "ACTIVE", version: 4 });

    (repo.findById as MockedFunction<ISeasonRepository["findById"]>)
      .mockResolvedValue(draftSeason);
    (repo.findActive as MockedFunction<ISeasonRepository["findActive"]>)
      .mockResolvedValue(null);
    (repo.activateWithOptimisticLock as MockedFunction<ISeasonRepository["activateWithOptimisticLock"]>)
      .mockResolvedValue(activeSeason);

    const result = await activateSeason(repo, { seasonId: "season-1" });

    expect(repo.activateWithOptimisticLock).toHaveBeenCalledWith("season-1", 3);
    expect(result.status).toBe("ACTIVE");
  });

  it("throws SeasonNotFoundError when season does not exist", async () => {
    (repo.findById as MockedFunction<ISeasonRepository["findById"]>)
      .mockResolvedValue(null);

    await expect(
      activateSeason(repo, { seasonId: "nonexistent" })
    ).rejects.toThrow(SeasonNotFoundError);

    expect(repo.activateWithOptimisticLock).not.toHaveBeenCalled();
  });

  it("throws SeasonInvalidStatusTransitionError for a FINISHED season", async () => {
    (repo.findById as MockedFunction<ISeasonRepository["findById"]>)
      .mockResolvedValue(makeSeason({ status: "FINISHED" }));

    const error = await activateSeason(repo, { seasonId: "season-1" }).catch(
      (e: unknown) => e
    );

    expect(error).toBeInstanceOf(SeasonInvalidStatusTransitionError);
    expect((error as SeasonInvalidStatusTransitionError).details).toEqual({
      from: "FINISHED",
      to: "ACTIVE",
    });
    expect(repo.activateWithOptimisticLock).not.toHaveBeenCalled();
  });

  it("throws SeasonInvalidStatusTransitionError for an already ACTIVE season", async () => {
    (repo.findById as MockedFunction<ISeasonRepository["findById"]>)
      .mockResolvedValue(makeSeason({ status: "ACTIVE" }));

    await expect(
      activateSeason(repo, { seasonId: "season-1" })
    ).rejects.toThrow(SeasonInvalidStatusTransitionError);

    expect(repo.activateWithOptimisticLock).not.toHaveBeenCalled();
  });

  it("throws SeasonAlreadyActiveError when another season is already ACTIVE", async () => {
    const draftSeason = makeSeason({ id: "season-1", status: "DRAFT" });
    const otherActiveSeason = makeSeason({ id: "season-other", status: "ACTIVE" });

    (repo.findById as MockedFunction<ISeasonRepository["findById"]>)
      .mockResolvedValue(draftSeason);
    (repo.findActive as MockedFunction<ISeasonRepository["findActive"]>)
      .mockResolvedValue(otherActiveSeason);

    await expect(
      activateSeason(repo, { seasonId: "season-1" })
    ).rejects.toThrow(SeasonAlreadyActiveError);

    expect(repo.activateWithOptimisticLock).not.toHaveBeenCalled();
  });
});
