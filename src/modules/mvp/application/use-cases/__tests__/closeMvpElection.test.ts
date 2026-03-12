import { describe, it, expect, vi, beforeEach } from "vitest";
import type { MockedFunction } from "vitest";
import { closeMvpElection, type CloseMvpElectionInput } from "../closeMvpElection";
import type { IMvpElectionRepository } from "../../../infrastructure/repositories/mvpElectionRepository";
import type { IMvpNominationRepository } from "../../../infrastructure/repositories/mvpNominationRepository";
import type { IMvpVoteRepository } from "../../../infrastructure/repositories/mvpVoteRepository";
import type { IUserRepository } from "../../../../users/infrastructure/repositories/userRepository";
import type { MvpElection } from "../../../domain/mvpElection";
import type { MvpNomination } from "../../../domain/mvpNomination";
import type { MvpVote } from "../../../domain/mvpVote";
import {
  MvpElectionNotFoundError,
  MvpElectionWrongStatusError,
  MvpElectionNoNominationsError,
} from "../../../domain/errors/mvpErrors";
import { UserNotFoundError } from "../../../../users/domain/errors/userErrors";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const NOW = new Date();

function makeElection(overrides: Partial<MvpElection> = {}): MvpElection {
  return {
    id: "election-1", seasonId: "season-1", matchdayId: "matchday-1",
    status: "PUBLIC_VOTING_OPEN",
    internalVotingOpensAt: new Date(), internalVotingClosesAt: new Date(),
    publicVotingOpensAt: new Date(), publicVotingClosesAt: new Date(),
    winnerPlayerId: null, closedAt: null,
    version: 1, createdAt: NOW, updatedAt: NOW,
    ...overrides,
  };
}

function makeNomination(playerId: string, teamId = "team-1"): MvpNomination {
  return {
    id: `nom-${playerId}`, seasonId: "season-1", matchdayId: "matchday-1",
    mvpElectionId: "election-1", teamId, playerId,
    nominatedByUserId: "president-1", createdAt: NOW, updatedAt: NOW,
  };
}

function makeVote(votedPlayerId: string, voteType: MvpVote["voteType"] = "PUBLIC"): MvpVote {
  return {
    id: `vote-${Math.random()}`, seasonId: "season-1", matchdayId: "matchday-1",
    mvpElectionId: "election-1", voterUserId: `voter-${Math.random()}`,
    votedPlayerId, sourceTeamId: null, voteType,
    createdAt: NOW, updatedAt: NOW,
  };
}

const INPUT: CloseMvpElectionInput = {
  electionId: "election-1",
  closedByUserId: "user-admin",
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

const voteRepo = {
  create: vi.fn(), findByElectionAndVoterAndType: vi.fn(), findAllByElection: vi.fn(),
} as unknown as IMvpVoteRepository;

const userRepo = { findById: vi.fn() } as unknown as IUserRepository;

const mockElectionFindById = electionRepo.findById as MockedFunction<typeof electionRepo.findById>;
const mockElectionClose = electionRepo.close as MockedFunction<typeof electionRepo.close>;
const mockNomAll = nominationRepo.findAllByElection as MockedFunction<typeof nominationRepo.findAllByElection>;
const mockVoteAll = voteRepo.findAllByElection as MockedFunction<typeof voteRepo.findAllByElection>;
const mockUserFindById = userRepo.findById as MockedFunction<typeof userRepo.findById>;

beforeEach(() => {
  vi.clearAllMocks();
  mockElectionFindById.mockResolvedValue(makeElection());
  mockUserFindById.mockResolvedValue({ id: "user-admin" } as never);
  mockNomAll.mockResolvedValue([makeNomination("player-1"), makeNomination("player-2", "team-2")]);
  mockVoteAll.mockResolvedValue([makeVote("player-1"), makeVote("player-1"), makeVote("player-2")]);
  mockElectionClose.mockResolvedValue(makeElection({ status: "CLOSED", winnerPlayerId: "player-1" }));
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("closeMvpElection", () => {
  it("closes election and picks player with most votes as winner", async () => {
    await closeMvpElection(electionRepo, nominationRepo, voteRepo, userRepo, INPUT);
    // player-1 has 2 votes, player-2 has 1
    expect(mockElectionClose).toHaveBeenCalledWith("election-1", "player-1", 1);
  });

  it("picks first nominated player as winner when votes are tied (alphabetical by playerId)", async () => {
    // Both players get 1 vote — tiebreaker: alphabetical playerId
    mockVoteAll.mockResolvedValue([makeVote("player-1"), makeVote("player-2")]);
    await closeMvpElection(electionRepo, nominationRepo, voteRepo, userRepo, INPUT);
    // "player-1" < "player-2" alphabetically
    expect(mockElectionClose).toHaveBeenCalledWith("election-1", "player-1", 1);
  });

  it("uses first nomination as winner when no votes exist", async () => {
    mockVoteAll.mockResolvedValue([]);
    await closeMvpElection(electionRepo, nominationRepo, voteRepo, userRepo, INPUT);
    // nominations[0].playerId = "player-1"
    expect(mockElectionClose).toHaveBeenCalledWith("election-1", "player-1", 1);
  });

  it("throws MvpElectionNotFoundError if election does not exist", async () => {
    mockElectionFindById.mockResolvedValue(null);
    await expect(closeMvpElection(electionRepo, nominationRepo, voteRepo, userRepo, INPUT))
      .rejects.toBeInstanceOf(MvpElectionNotFoundError);
  });

  it("throws MvpElectionWrongStatusError if election is not PUBLIC_VOTING_OPEN", async () => {
    mockElectionFindById.mockResolvedValue(makeElection({ status: "INTERNAL_VOTING_OPEN" }));
    await expect(closeMvpElection(electionRepo, nominationRepo, voteRepo, userRepo, INPUT))
      .rejects.toBeInstanceOf(MvpElectionWrongStatusError);
  });

  it("throws UserNotFoundError if acting user does not exist", async () => {
    mockUserFindById.mockResolvedValue(null);
    await expect(closeMvpElection(electionRepo, nominationRepo, voteRepo, userRepo, INPUT))
      .rejects.toBeInstanceOf(UserNotFoundError);
  });

  it("throws MvpElectionNoNominationsError if there are no nominations", async () => {
    mockNomAll.mockResolvedValue([]);
    await expect(closeMvpElection(electionRepo, nominationRepo, voteRepo, userRepo, INPUT))
      .rejects.toBeInstanceOf(MvpElectionNoNominationsError);
  });
});
