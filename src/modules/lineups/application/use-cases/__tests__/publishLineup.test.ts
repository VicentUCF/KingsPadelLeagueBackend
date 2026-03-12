import { describe, it, expect, vi, beforeEach } from "vitest";
import type { MockedFunction } from "vitest";
import { publishLineup, type PublishLineupInput } from "../publishLineup";
import type { ILineupRepository } from "../../../infrastructure/repositories/lineupRepository";
import type { IUserRepository } from "../../../../users/infrastructure/repositories/userRepository";
import type { Lineup } from "../../../domain/lineup";
import {
  LineupNotFoundError,
  LineupNotLockedError,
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
    submittedAt: NOW, lockedAt: NOW, publishedAt: null,
    status: "LOCKED", isAdminOverride: false, overrideReason: null,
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
    submitNew: vi.fn(), reSubmit: vi.fn(), lock: vi.fn(),
    publish: vi.fn().mockResolvedValue(makeLineup({ status: "PUBLISHED", publishedAt: NOW })),
    forceChange: vi.fn(),
    findById: vi.fn().mockResolvedValue(makeLineup()),
    findByFixtureAndTeam: vi.fn().mockResolvedValue(null),
    findAllByFixture: vi.fn().mockResolvedValue([]),
  };
}

function makeMockUserRepo() {
  return { findById: vi.fn().mockResolvedValue({ id: "user-admin" }) } as unknown as IUserRepository;
}

function makeValidInput(overrides: Partial<PublishLineupInput> = {}): PublishLineupInput {
  return { lineupId: "lineup-1", publishedByUserId: "user-admin", ...overrides };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("publishLineup", () => {
  let lineupRepo: ILineupRepository;
  let userRepo: IUserRepository;

  beforeEach(() => {
    lineupRepo = makeMockLineupRepo();
    userRepo = makeMockUserRepo();
  });

  const run = (input?: Partial<PublishLineupInput>) =>
    publishLineup(lineupRepo, userRepo, makeValidInput(input));

  it("publishes a LOCKED lineup", async () => {
    const result = await run();
    expect(lineupRepo.publish).toHaveBeenCalledWith("lineup-1", expect.any(Date), 1);
    expect(result.status).toBe("PUBLISHED");
  });

  it("throws LineupNotFoundError when lineup does not exist", async () => {
    (lineupRepo.findById as MockedFunction<ILineupRepository["findById"]>).mockResolvedValue(null);
    await expect(run()).rejects.toThrow(LineupNotFoundError);
    expect(lineupRepo.publish).not.toHaveBeenCalled();
  });

  it("throws LineupNotLockedError when lineup is SUBMITTED", async () => {
    (lineupRepo.findById as MockedFunction<ILineupRepository["findById"]>)
      .mockResolvedValue(makeLineup({ status: "SUBMITTED", lockedAt: null }));
    await expect(run()).rejects.toThrow(LineupNotLockedError);
    expect(lineupRepo.publish).not.toHaveBeenCalled();
  });

  it("throws LineupNotLockedError when lineup is PUBLISHED", async () => {
    (lineupRepo.findById as MockedFunction<ILineupRepository["findById"]>)
      .mockResolvedValue(makeLineup({ status: "PUBLISHED", publishedAt: NOW }));
    await expect(run()).rejects.toThrow(LineupNotLockedError);
    expect(lineupRepo.publish).not.toHaveBeenCalled();
  });

  it("throws UserNotFoundError when acting user does not exist", async () => {
    (userRepo.findById as MockedFunction<IUserRepository["findById"]>).mockResolvedValue(null);
    await expect(run()).rejects.toThrow(UserNotFoundError);
    expect(lineupRepo.publish).not.toHaveBeenCalled();
  });

  it("passes the lineup version to the publish call for optimistic locking", async () => {
    (lineupRepo.findById as MockedFunction<ILineupRepository["findById"]>)
      .mockResolvedValue(makeLineup({ version: 3 }));
    await run();
    expect(lineupRepo.publish).toHaveBeenCalledWith("lineup-1", expect.any(Date), 3);
  });
});
