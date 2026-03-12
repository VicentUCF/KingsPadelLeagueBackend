import { describe, it, expect, vi, beforeEach } from "vitest";
import type { MockedFunction } from "vitest";
import { advanceMvpElection, type AdvanceMvpElectionInput } from "../advanceMvpElection";
import type { IMvpElectionRepository } from "../../../infrastructure/repositories/mvpElectionRepository";
import type { IUserRepository } from "../../../../users/infrastructure/repositories/userRepository";
import type { MvpElection } from "../../../domain/mvpElection";
import {
  MvpElectionNotFoundError,
  MvpElectionWrongStatusError,
} from "../../../domain/errors/mvpErrors";
import { UserNotFoundError } from "../../../../users/domain/errors/userErrors";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const NOW = new Date();

function makeElection(overrides: Partial<MvpElection> = {}): MvpElection {
  return {
    id: "election-1", seasonId: "season-1", matchdayId: "matchday-1",
    status: "DRAFT",
    internalVotingOpensAt: new Date(), internalVotingClosesAt: new Date(),
    publicVotingOpensAt: new Date(), publicVotingClosesAt: new Date(),
    winnerPlayerId: null, closedAt: null,
    version: 1, createdAt: NOW, updatedAt: NOW,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

const electionRepo = {
  create: vi.fn(),
  findById: vi.fn(),
  findByMatchday: vi.fn(),
  advance: vi.fn(),
  close: vi.fn(),
} as unknown as IMvpElectionRepository;

const userRepo = {
  findById: vi.fn(),
} as unknown as IUserRepository;

const mockFindById = electionRepo.findById as MockedFunction<typeof electionRepo.findById>;
const mockAdvance = electionRepo.advance as MockedFunction<typeof electionRepo.advance>;
const mockUserFindById = userRepo.findById as MockedFunction<typeof userRepo.findById>;

const INPUT: AdvanceMvpElectionInput = {
  electionId: "election-1",
  advancedByUserId: "user-admin",
};

beforeEach(() => {
  vi.clearAllMocks();
  mockUserFindById.mockResolvedValue({ id: "user-admin" } as never);
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("advanceMvpElection", () => {
  it("advances DRAFT → NOMINATIONS_OPEN", async () => {
    const advanced = makeElection({ status: "NOMINATIONS_OPEN", version: 2 });
    mockFindById.mockResolvedValue(makeElection({ status: "DRAFT" }));
    mockAdvance.mockResolvedValue(advanced);

    const result = await advanceMvpElection(electionRepo, userRepo, INPUT);
    expect(mockAdvance).toHaveBeenCalledWith("election-1", "NOMINATIONS_OPEN", 1);
    expect(result.status).toBe("NOMINATIONS_OPEN");
  });

  it("advances NOMINATIONS_OPEN → INTERNAL_VOTING_OPEN", async () => {
    const advanced = makeElection({ status: "INTERNAL_VOTING_OPEN", version: 3 });
    mockFindById.mockResolvedValue(makeElection({ status: "NOMINATIONS_OPEN", version: 2 }));
    mockAdvance.mockResolvedValue(advanced);

    const result = await advanceMvpElection(electionRepo, userRepo, INPUT);
    expect(mockAdvance).toHaveBeenCalledWith("election-1", "INTERNAL_VOTING_OPEN", 2);
    expect(result.status).toBe("INTERNAL_VOTING_OPEN");
  });

  it("advances INTERNAL_VOTING_OPEN → PUBLIC_VOTING_OPEN", async () => {
    const advanced = makeElection({ status: "PUBLIC_VOTING_OPEN", version: 4 });
    mockFindById.mockResolvedValue(makeElection({ status: "INTERNAL_VOTING_OPEN", version: 3 }));
    mockAdvance.mockResolvedValue(advanced);

    const result = await advanceMvpElection(electionRepo, userRepo, INPUT);
    expect(mockAdvance).toHaveBeenCalledWith("election-1", "PUBLIC_VOTING_OPEN", 3);
    expect(result.status).toBe("PUBLIC_VOTING_OPEN");
  });

  it("throws MvpElectionNotFoundError if election does not exist", async () => {
    mockFindById.mockResolvedValue(null);
    await expect(advanceMvpElection(electionRepo, userRepo, INPUT))
      .rejects.toBeInstanceOf(MvpElectionNotFoundError);
  });

  it("throws MvpElectionWrongStatusError if election is PUBLIC_VOTING_OPEN", async () => {
    mockFindById.mockResolvedValue(makeElection({ status: "PUBLIC_VOTING_OPEN" }));
    await expect(advanceMvpElection(electionRepo, userRepo, INPUT))
      .rejects.toBeInstanceOf(MvpElectionWrongStatusError);
  });

  it("throws MvpElectionWrongStatusError if election is CLOSED", async () => {
    mockFindById.mockResolvedValue(makeElection({ status: "CLOSED" }));
    await expect(advanceMvpElection(electionRepo, userRepo, INPUT))
      .rejects.toBeInstanceOf(MvpElectionWrongStatusError);
  });

  it("throws UserNotFoundError if acting user does not exist", async () => {
    mockFindById.mockResolvedValue(makeElection({ status: "DRAFT" }));
    mockUserFindById.mockResolvedValue(null);
    await expect(advanceMvpElection(electionRepo, userRepo, INPUT))
      .rejects.toBeInstanceOf(UserNotFoundError);
  });
});
