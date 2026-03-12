import { describe, it, expect, vi, beforeEach } from "vitest";
import type { MockedFunction } from "vitest";
import { nominateMvp, type NominateMvpInput } from "../nominateMvp";
import type { IMvpElectionRepository } from "../../../infrastructure/repositories/mvpElectionRepository";
import type { IMvpNominationRepository } from "../../../infrastructure/repositories/mvpNominationRepository";
import type { IPlayerRepository } from "../../../../players/infrastructure/repositories/playerRepository";
import type { IUserRepository } from "../../../../users/infrastructure/repositories/userRepository";
import type { MvpElection } from "../../../domain/mvpElection";
import type { MvpNomination } from "../../../domain/mvpNomination";
import type { Player } from "../../../../players/domain/player";
import {
  MvpElectionNotFoundError,
  MvpElectionWrongStatusError,
  MvpNominationAlreadyExistsError,
} from "../../../domain/errors/mvpErrors";
import { PlayerNotFoundError } from "../../../../players/domain/errors/playerErrors";
import { UserNotFoundError } from "../../../../users/domain/errors/userErrors";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const NOW = new Date();

function makeElection(overrides: Partial<MvpElection> = {}): MvpElection {
  return {
    id: "election-1", seasonId: "season-1", matchdayId: "matchday-1",
    status: "NOMINATIONS_OPEN",
    internalVotingOpensAt: new Date(), internalVotingClosesAt: new Date(),
    publicVotingOpensAt: new Date(), publicVotingClosesAt: new Date(),
    winnerPlayerId: null, closedAt: null,
    version: 1, createdAt: NOW, updatedAt: NOW,
    ...overrides,
  };
}

function makeNomination(overrides: Partial<MvpNomination> = {}): MvpNomination {
  return {
    id: "nom-1", seasonId: "season-1", matchdayId: "matchday-1",
    mvpElectionId: "election-1", teamId: "team-1", playerId: "player-1",
    nominatedByUserId: "user-1", createdAt: NOW, updatedAt: NOW,
    ...overrides,
  };
}

const INPUT: NominateMvpInput = {
  electionId: "election-1",
  teamId: "team-1",
  playerId: "player-1",
  nominatedByUserId: "user-1",
};

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

const electionRepo = {
  findById: vi.fn(), create: vi.fn(), findByMatchday: vi.fn(), advance: vi.fn(), close: vi.fn(),
} as unknown as IMvpElectionRepository;

const nominationRepo = {
  create: vi.fn(), findByElectionAndTeam: vi.fn(), findAllByElection: vi.fn(),
} as unknown as IMvpNominationRepository;

const playerRepo = { findById: vi.fn(), create: vi.fn() } as unknown as IPlayerRepository;
const userRepo = { findById: vi.fn() } as unknown as IUserRepository;

const mockElectionFindById = electionRepo.findById as MockedFunction<typeof electionRepo.findById>;
const mockNomFindByTeam = nominationRepo.findByElectionAndTeam as MockedFunction<typeof nominationRepo.findByElectionAndTeam>;
const mockNomCreate = nominationRepo.create as MockedFunction<typeof nominationRepo.create>;
const mockPlayerFindById = playerRepo.findById as MockedFunction<typeof playerRepo.findById>;
const mockUserFindById = userRepo.findById as MockedFunction<typeof userRepo.findById>;

beforeEach(() => {
  vi.clearAllMocks();
  mockElectionFindById.mockResolvedValue(makeElection());
  mockUserFindById.mockResolvedValue({ id: "user-1" } as never);
  mockPlayerFindById.mockResolvedValue({ id: "player-1" } as unknown as Player);
  mockNomFindByTeam.mockResolvedValue(null);
  mockNomCreate.mockResolvedValue(makeNomination());
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("nominateMvp", () => {
  it("creates a nomination", async () => {
    const result = await nominateMvp(electionRepo, nominationRepo, playerRepo, userRepo, INPUT);
    expect(result.playerId).toBe("player-1");
    expect(mockNomCreate).toHaveBeenCalledOnce();
  });

  it("throws MvpElectionNotFoundError if election does not exist", async () => {
    mockElectionFindById.mockResolvedValue(null);
    await expect(nominateMvp(electionRepo, nominationRepo, playerRepo, userRepo, INPUT))
      .rejects.toBeInstanceOf(MvpElectionNotFoundError);
  });

  it("throws MvpElectionWrongStatusError if election is not NOMINATIONS_OPEN", async () => {
    mockElectionFindById.mockResolvedValue(makeElection({ status: "DRAFT" }));
    await expect(nominateMvp(electionRepo, nominationRepo, playerRepo, userRepo, INPUT))
      .rejects.toBeInstanceOf(MvpElectionWrongStatusError);
  });

  it("throws UserNotFoundError if user does not exist", async () => {
    mockUserFindById.mockResolvedValue(null);
    await expect(nominateMvp(electionRepo, nominationRepo, playerRepo, userRepo, INPUT))
      .rejects.toBeInstanceOf(UserNotFoundError);
  });

  it("throws PlayerNotFoundError if player does not exist", async () => {
    mockPlayerFindById.mockResolvedValue(null);
    await expect(nominateMvp(electionRepo, nominationRepo, playerRepo, userRepo, INPUT))
      .rejects.toBeInstanceOf(PlayerNotFoundError);
  });

  it("throws MvpNominationAlreadyExistsError if team already nominated in this election", async () => {
    mockNomFindByTeam.mockResolvedValue(makeNomination());
    await expect(nominateMvp(electionRepo, nominationRepo, playerRepo, userRepo, INPUT))
      .rejects.toBeInstanceOf(MvpNominationAlreadyExistsError);
  });
});
