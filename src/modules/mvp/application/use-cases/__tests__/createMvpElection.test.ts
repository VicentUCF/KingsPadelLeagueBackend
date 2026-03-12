import { describe, it, expect, vi, beforeEach } from "vitest";
import type { MockedFunction } from "vitest";
import { createMvpElection, type CreateMvpElectionInput } from "../createMvpElection";
import type { IMvpElectionRepository } from "../../../infrastructure/repositories/mvpElectionRepository";
import type { IMatchdayRepository } from "../../../../matchdays/infrastructure/repositories/matchdayRepository";
import type { IUserRepository } from "../../../../users/infrastructure/repositories/userRepository";
import type { MvpElection } from "../../../domain/mvpElection";
import type { Matchday } from "../../../../matchdays/domain/matchday";
import {
  MvpElectionAlreadyExistsError,
  MvpElectionInvalidDatesError,
} from "../../../domain/errors/mvpErrors";
import { MatchdayNotFoundError } from "../../../../matchdays/domain/errors/matchdayErrors";
import { UserNotFoundError } from "../../../../users/domain/errors/userErrors";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const NOW = new Date("2026-01-01T00:00:00Z");

function makeMatchday(overrides: Partial<Matchday> = {}): Matchday {
  return {
    id: "matchday-1", seasonId: "season-1", number: 1, stage: "REGULAR",
    name: "Matchday 1", description: null,
    lineupDeadlineAt: new Date("2026-01-10T10:00:00Z"),
    lineupsPublishAt: new Date("2026-01-10T12:00:00Z"),
    scheduledDate: new Date("2026-01-11T00:00:00Z"),
    status: "DRAFT", closedAt: null, createdAt: NOW, updatedAt: NOW,
    ...overrides,
  };
}

function makeElection(overrides: Partial<MvpElection> = {}): MvpElection {
  return {
    id: "election-1", seasonId: "season-1", matchdayId: "matchday-1",
    status: "DRAFT",
    internalVotingOpensAt: new Date("2026-01-11T10:00:00Z"),
    internalVotingClosesAt: new Date("2026-01-11T14:00:00Z"),
    publicVotingOpensAt: new Date("2026-01-11T15:00:00Z"),
    publicVotingClosesAt: new Date("2026-01-12T00:00:00Z"),
    winnerPlayerId: null, closedAt: null,
    version: 1, createdAt: NOW, updatedAt: NOW,
    ...overrides,
  };
}

function makeInput(overrides: Partial<CreateMvpElectionInput> = {}): CreateMvpElectionInput {
  return {
    seasonId: "season-1",
    matchdayId: "matchday-1",
    createdByUserId: "user-admin",
    internalVotingOpensAt: new Date("2026-01-11T10:00:00Z"),
    internalVotingClosesAt: new Date("2026-01-11T14:00:00Z"),
    publicVotingOpensAt: new Date("2026-01-11T15:00:00Z"),
    publicVotingClosesAt: new Date("2026-01-12T00:00:00Z"),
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

const matchdayRepo = {
  findById: vi.fn(),
  create: vi.fn(),
  findBySeason: vi.fn(),
  findByNumberAndStage: vi.fn(),
  update: vi.fn(),
} as unknown as IMatchdayRepository;

const userRepo = {
  findById: vi.fn(),
} as unknown as IUserRepository;

const mockCreate = electionRepo.create as MockedFunction<typeof electionRepo.create>;
const mockFindByMatchday = electionRepo.findByMatchday as MockedFunction<typeof electionRepo.findByMatchday>;
const mockMatchdayFindById = matchdayRepo.findById as MockedFunction<typeof matchdayRepo.findById>;
const mockUserFindById = userRepo.findById as MockedFunction<typeof userRepo.findById>;

beforeEach(() => {
  vi.clearAllMocks();
  mockUserFindById.mockResolvedValue({ id: "user-admin" } as never);
  mockMatchdayFindById.mockResolvedValue(makeMatchday());
  mockFindByMatchday.mockResolvedValue(null);
  mockCreate.mockResolvedValue(makeElection());
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("createMvpElection", () => {
  it("creates a DRAFT election", async () => {
    const result = await createMvpElection(electionRepo, matchdayRepo, userRepo, makeInput());
    expect(result.status).toBe("DRAFT");
    expect(mockCreate).toHaveBeenCalledOnce();
  });

  it("throws UserNotFoundError if user does not exist", async () => {
    mockUserFindById.mockResolvedValue(null);
    await expect(
      createMvpElection(electionRepo, matchdayRepo, userRepo, makeInput())
    ).rejects.toBeInstanceOf(UserNotFoundError);
  });

  it("throws MatchdayNotFoundError if matchday does not exist", async () => {
    mockMatchdayFindById.mockResolvedValue(null);
    await expect(
      createMvpElection(electionRepo, matchdayRepo, userRepo, makeInput())
    ).rejects.toBeInstanceOf(MatchdayNotFoundError);
  });

  it("throws MatchdayNotFoundError if matchday belongs to a different season", async () => {
    mockMatchdayFindById.mockResolvedValue(makeMatchday({ seasonId: "other-season" }));
    await expect(
      createMvpElection(electionRepo, matchdayRepo, userRepo, makeInput())
    ).rejects.toBeInstanceOf(MatchdayNotFoundError);
  });

  it("throws MvpElectionAlreadyExistsError if election exists for matchday", async () => {
    mockFindByMatchday.mockResolvedValue(makeElection());
    await expect(
      createMvpElection(electionRepo, matchdayRepo, userRepo, makeInput())
    ).rejects.toBeInstanceOf(MvpElectionAlreadyExistsError);
  });

  it("throws MvpElectionInvalidDatesError if internalVotingOpensAt >= internalVotingClosesAt", async () => {
    const t = new Date("2026-01-11T10:00:00Z");
    await expect(
      createMvpElection(electionRepo, matchdayRepo, userRepo, makeInput({
        internalVotingOpensAt: t,
        internalVotingClosesAt: t,
      }))
    ).rejects.toBeInstanceOf(MvpElectionInvalidDatesError);
  });

  it("throws MvpElectionInvalidDatesError if internalVotingClosesAt >= publicVotingOpensAt", async () => {
    const t = new Date("2026-01-11T14:00:00Z");
    await expect(
      createMvpElection(electionRepo, matchdayRepo, userRepo, makeInput({
        internalVotingClosesAt: t,
        publicVotingOpensAt: t,
      }))
    ).rejects.toBeInstanceOf(MvpElectionInvalidDatesError);
  });

  it("throws MvpElectionInvalidDatesError if publicVotingOpensAt >= publicVotingClosesAt", async () => {
    const t = new Date("2026-01-11T15:00:00Z");
    await expect(
      createMvpElection(electionRepo, matchdayRepo, userRepo, makeInput({
        publicVotingOpensAt: t,
        publicVotingClosesAt: t,
      }))
    ).rejects.toBeInstanceOf(MvpElectionInvalidDatesError);
  });
});
