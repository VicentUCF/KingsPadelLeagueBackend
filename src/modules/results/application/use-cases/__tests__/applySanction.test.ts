import { describe, it, expect, vi, beforeEach } from "vitest";
import type { MockedFunction } from "vitest";
import { applySanction, type ApplySanctionInput } from "../applySanction";
import type { ISanctionRepository } from "../../../infrastructure/repositories/sanctionRepository";
import type { IUserRepository } from "../../../../users/infrastructure/repositories/userRepository";
import type { Sanction } from "../../../domain/sanction";
import { SanctionDuplicateError } from "../../../domain/errors/resultErrors";
import { UserNotFoundError } from "../../../../users/domain/errors/userErrors";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const NOW = new Date();

function makeSanction(overrides: Partial<Sanction> = {}): Sanction {
  return {
    id: "sanction-1", seasonId: "season-1", teamId: "team-1",
    fixtureId: null, matchdayId: null,
    type: "LATE_LINEUP", pointsDelta: -1,
    reason: "Late lineup submission",
    dedupeKey: "late-lineup-matchday-1-team-1",
    appliedByUserId: "user-admin",
    appliedAt: NOW,
    reversedAt: null, reversedByUserId: null, reversalReason: null,
    createdAt: NOW, updatedAt: NOW,
    ...overrides,
  };
}

function makeMockSanctionRepo(): ISanctionRepository {
  return {
    create: vi.fn().mockResolvedValue(makeSanction()),
    findBySeasonAndDedupeKey: vi.fn().mockResolvedValue(null),
    findAllActiveBySeason: vi.fn().mockResolvedValue([]),
  };
}

function makeMockUserRepo() {
  return { findById: vi.fn().mockResolvedValue({ id: "user-admin" }) } as unknown as IUserRepository;
}

function makeValidInput(overrides: Partial<ApplySanctionInput> = {}): ApplySanctionInput {
  return {
    seasonId: "season-1", teamId: "team-1",
    type: "LATE_LINEUP", pointsDelta: -1,
    reason: "Late lineup submission",
    dedupeKey: "late-lineup-matchday-1-team-1",
    appliedByUserId: "user-admin",
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("applySanction", () => {
  let sanctionRepo: ISanctionRepository;
  let userRepo: IUserRepository;

  beforeEach(() => {
    sanctionRepo = makeMockSanctionRepo();
    userRepo = makeMockUserRepo();
  });

  const run = (input?: Partial<ApplySanctionInput>) =>
    applySanction(sanctionRepo, userRepo, makeValidInput(input));

  it("creates a sanction when all rules pass", async () => {
    const result = await run();
    expect(sanctionRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        seasonId: "season-1", teamId: "team-1",
        type: "LATE_LINEUP", pointsDelta: -1,
        dedupeKey: "late-lineup-matchday-1-team-1",
      })
    );
    expect(result.type).toBe("LATE_LINEUP");
  });

  it("supports positive pointsDelta for bonus sanctions", async () => {
    await run({ type: "ADMIN_DECISION", pointsDelta: 2 });
    expect(sanctionRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ type: "ADMIN_DECISION", pointsDelta: 2 })
    );
  });

  it("throws UserNotFoundError when acting user does not exist", async () => {
    (userRepo.findById as MockedFunction<IUserRepository["findById"]>).mockResolvedValue(null);
    await expect(run()).rejects.toThrow(UserNotFoundError);
    expect(sanctionRepo.create).not.toHaveBeenCalled();
  });

  it("throws SanctionDuplicateError when dedupeKey already exists for season", async () => {
    (sanctionRepo.findBySeasonAndDedupeKey as MockedFunction<ISanctionRepository["findBySeasonAndDedupeKey"]>)
      .mockResolvedValue(makeSanction());
    await expect(run()).rejects.toThrow(SanctionDuplicateError);
    expect(sanctionRepo.create).not.toHaveBeenCalled();
  });

  it("includes optional fixtureId when provided", async () => {
    await run({ fixtureId: "fixture-1" });
    expect(sanctionRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ fixtureId: "fixture-1" })
    );
  });
});
