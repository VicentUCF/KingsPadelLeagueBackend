import { describe, it, expect, vi, beforeEach } from "vitest";
import type { MockedFunction } from "vitest";
import { lockLineup, type LockLineupInput } from "../lockLineup";
import type { ILineupRepository } from "../../../infrastructure/repositories/lineupRepository";
import type { IUserRepository } from "../../../../users/infrastructure/repositories/userRepository";
import type { Lineup } from "../../../domain/lineup";
import {
  LineupNotFoundError,
  LineupNotSubmittedError,
} from "../../../domain/errors/lineupErrors";
import { UserNotFoundError } from "../../../../users/domain/errors/userErrors";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const NOW = new Date();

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

function makeMockLineupRepo(): ILineupRepository {
  return {
    submitNew: vi.fn(), reSubmit: vi.fn(),
    lock: vi.fn().mockResolvedValue(makeLineup({ status: "LOCKED", lockedAt: NOW })),
    publish: vi.fn(), forceChange: vi.fn(),
    findById: vi.fn().mockResolvedValue(makeLineup()),
    findByFixtureAndTeam: vi.fn().mockResolvedValue(null),
    findAllByFixture: vi.fn().mockResolvedValue([]),
  };
}

function makeMockUserRepo() {
  return { findById: vi.fn().mockResolvedValue({ id: "user-admin" }) } as unknown as IUserRepository;
}

function makeValidInput(overrides: Partial<LockLineupInput> = {}): LockLineupInput {
  return { lineupId: "lineup-1", lockedByUserId: "user-admin", ...overrides };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("lockLineup", () => {
  let lineupRepo: ILineupRepository;
  let userRepo: IUserRepository;

  beforeEach(() => {
    lineupRepo = makeMockLineupRepo();
    userRepo = makeMockUserRepo();
  });

  const run = (input?: Partial<LockLineupInput>) =>
    lockLineup(lineupRepo, userRepo, makeValidInput(input));

  it("locks a SUBMITTED lineup", async () => {
    const result = await run();
    expect(lineupRepo.lock).toHaveBeenCalledWith("lineup-1", expect.any(Date), 1);
    expect(result.status).toBe("LOCKED");
  });

  it("throws LineupNotFoundError when lineup does not exist", async () => {
    (lineupRepo.findById as MockedFunction<ILineupRepository["findById"]>).mockResolvedValue(null);
    await expect(run()).rejects.toThrow(LineupNotFoundError);
    expect(lineupRepo.lock).not.toHaveBeenCalled();
  });

  it("throws LineupNotSubmittedError when lineup is LOCKED", async () => {
    (lineupRepo.findById as MockedFunction<ILineupRepository["findById"]>)
      .mockResolvedValue(makeLineup({ status: "LOCKED" }));
    await expect(run()).rejects.toThrow(LineupNotSubmittedError);
    expect(lineupRepo.lock).not.toHaveBeenCalled();
  });

  it("throws LineupNotSubmittedError when lineup is PUBLISHED", async () => {
    (lineupRepo.findById as MockedFunction<ILineupRepository["findById"]>)
      .mockResolvedValue(makeLineup({ status: "PUBLISHED" }));
    await expect(run()).rejects.toThrow(LineupNotSubmittedError);
    expect(lineupRepo.lock).not.toHaveBeenCalled();
  });

  it("throws UserNotFoundError when acting user does not exist", async () => {
    (userRepo.findById as MockedFunction<IUserRepository["findById"]>).mockResolvedValue(null);
    await expect(run()).rejects.toThrow(UserNotFoundError);
    expect(lineupRepo.lock).not.toHaveBeenCalled();
  });

  it("passes the lineup version to the lock call for optimistic locking", async () => {
    (lineupRepo.findById as MockedFunction<ILineupRepository["findById"]>)
      .mockResolvedValue(makeLineup({ version: 5 }));
    await run();
    expect(lineupRepo.lock).toHaveBeenCalledWith("lineup-1", expect.any(Date), 5);
  });
});
