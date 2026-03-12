import { describe, it, expect, vi, beforeEach } from "vitest";
import type { MockedFunction } from "vitest";
import { votePublicMvp, type VotePublicMvpInput } from "../votePublicMvp";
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
  MvpPlayerNotNominatedError,
  MvpVoteAlreadyExistsError,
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

function makeNomination(playerId: string): MvpNomination {
  return {
    id: `nom-${playerId}`, seasonId: "season-1", matchdayId: "matchday-1",
    mvpElectionId: "election-1", teamId: "team-1", playerId,
    nominatedByUserId: "president-1", createdAt: NOW, updatedAt: NOW,
  };
}

function makeVote(): MvpVote {
  return {
    id: "vote-1", seasonId: "season-1", matchdayId: "matchday-1",
    mvpElectionId: "election-1", voterUserId: "user-public",
    votedPlayerId: "player-1", sourceTeamId: null,
    voteType: "PUBLIC", createdAt: NOW, updatedAt: NOW,
  };
}

const INPUT: VotePublicMvpInput = {
  electionId: "election-1",
  voterUserId: "user-public",
  votedPlayerId: "player-1",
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
const mockNomAll = nominationRepo.findAllByElection as MockedFunction<typeof nominationRepo.findAllByElection>;
const mockVoteFindByVoter = voteRepo.findByElectionAndVoterAndType as MockedFunction<typeof voteRepo.findByElectionAndVoterAndType>;
const mockVoteCreate = voteRepo.create as MockedFunction<typeof voteRepo.create>;
const mockUserFindById = userRepo.findById as MockedFunction<typeof userRepo.findById>;

beforeEach(() => {
  vi.clearAllMocks();
  mockElectionFindById.mockResolvedValue(makeElection());
  mockUserFindById.mockResolvedValue({ id: "user-public" } as never);
  mockNomAll.mockResolvedValue([makeNomination("player-1"), makeNomination("player-2")]);
  mockVoteFindByVoter.mockResolvedValue(null);
  mockVoteCreate.mockResolvedValue(makeVote());
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("votePublicMvp", () => {
  it("casts a public vote successfully", async () => {
    const result = await votePublicMvp(electionRepo, nominationRepo, voteRepo, userRepo, INPUT);
    expect(result.voteType).toBe("PUBLIC");
    expect(mockVoteCreate).toHaveBeenCalledOnce();
  });

  it("throws MvpElectionNotFoundError if election does not exist", async () => {
    mockElectionFindById.mockResolvedValue(null);
    await expect(votePublicMvp(electionRepo, nominationRepo, voteRepo, userRepo, INPUT))
      .rejects.toBeInstanceOf(MvpElectionNotFoundError);
  });

  it("throws MvpElectionWrongStatusError if election is not PUBLIC_VOTING_OPEN", async () => {
    mockElectionFindById.mockResolvedValue(makeElection({ status: "INTERNAL_VOTING_OPEN" }));
    await expect(votePublicMvp(electionRepo, nominationRepo, voteRepo, userRepo, INPUT))
      .rejects.toBeInstanceOf(MvpElectionWrongStatusError);
  });

  it("throws UserNotFoundError if voter does not exist", async () => {
    mockUserFindById.mockResolvedValue(null);
    await expect(votePublicMvp(electionRepo, nominationRepo, voteRepo, userRepo, INPUT))
      .rejects.toBeInstanceOf(UserNotFoundError);
  });

  it("throws MvpPlayerNotNominatedError if voted player is not nominated", async () => {
    await expect(
      votePublicMvp(electionRepo, nominationRepo, voteRepo, userRepo, {
        ...INPUT, votedPlayerId: "player-99",
      })
    ).rejects.toBeInstanceOf(MvpPlayerNotNominatedError);
  });

  it("throws MvpVoteAlreadyExistsError if user already cast a public vote", async () => {
    mockVoteFindByVoter.mockResolvedValue(makeVote());
    await expect(votePublicMvp(electionRepo, nominationRepo, voteRepo, userRepo, INPUT))
      .rejects.toBeInstanceOf(MvpVoteAlreadyExistsError);
  });
});
