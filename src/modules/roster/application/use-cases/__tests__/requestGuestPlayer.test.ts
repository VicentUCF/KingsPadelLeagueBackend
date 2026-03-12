import { describe, it, expect, vi, beforeEach } from "vitest";
import type { MockedFunction } from "vitest";
import { requestGuestPlayer, type RequestGuestPlayerInput } from "../requestGuestPlayer";
import type { IFixtureRepository } from "../../../../fixtures/infrastructure/repositories/fixtureRepository";
import type { IPlayerRepository } from "../../../../players/infrastructure/repositories/playerRepository";
import type { IUserRepository } from "../../../../users/infrastructure/repositories/userRepository";
import type { IMembershipRepository } from "../../../infrastructure/repositories/membershipRepository";
import type { IGuestRequestRepository } from "../../../infrastructure/repositories/guestRequestRepository";
import type { Fixture } from "../../../../fixtures/domain/fixture";
import type { Player } from "../../../../players/domain/player";
import type { TeamMembership } from "../../../domain/membership";
import type { GuestApprovalRequest } from "../../../domain/guestRequest";
import { FixtureNotFoundError } from "../../../../fixtures/domain/errors/fixtureErrors";
import { PlayerNotFoundError } from "../../../../players/domain/errors/playerErrors";
import {
  FixtureNotOpenForGuestsError,
  GuestNotAllowedInPlayoffError,
  GuestRequestAlreadyExistsError,
  PlayerAlreadyRegularMemberError,
  TeamNotInFixtureError,
} from "../../../domain/errors/rosterErrors";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const NOW = new Date("2025-03-01T18:00:00.000Z");

function makeFixture(overrides: Partial<Fixture> = {}): Fixture {
  return {
    id: "fixture-1", seasonId: "season-1", matchdayId: "matchday-1",
    stage: "REGULAR", homeTeamId: "team-1", awayTeamId: "team-2",
    scheduledAt: NOW, playedAt: null, status: "SCHEDULED",
    homePointsAwarded: null, awayPointsAwarded: null,
    winnerTeamId: null, loserTeamId: null,
    isForfeit: false, forfeitReason: null, version: 1,
    createdAt: NOW, updatedAt: NOW, canceledAt: null,
    ...overrides,
  };
}

function makePlayer(overrides: Partial<Player> = {}): Player {
  return {
    id: "player-guest", userId: null, firstName: "Guest", lastName: "Player",
    nickName: null, fullName: null, profileImageUrl: null, birthDate: null,
    dominantSide: null, bio: null, isActive: true, createdAt: NOW, updatedAt: NOW,
    ...overrides,
  };
}

function makeMembership(overrides: Partial<TeamMembership> = {}): TeamMembership {
  return {
    id: "mem-1", seasonId: "season-1", teamId: "team-1", playerId: "player-guest",
    fixtureId: null, type: "REGULAR", status: "ACTIVE", effectiveFrom: NOW,
    effectiveTo: null, approvedByUserId: null, approvalNotes: null,
    removedAt: null, createdAt: NOW, updatedAt: NOW,
    ...overrides,
  };
}

function makeGuestRequest(overrides: Partial<GuestApprovalRequest> = {}): GuestApprovalRequest {
  return {
    id: "gr-1", seasonId: "season-1", fixtureId: "fixture-1",
    teamId: "team-1", playerId: "player-guest", requestedByUserId: "user-president",
    justification: "needed", status: "PENDING",
    decidedByUserId: null, decidedAt: null, decisionNotes: null,
    canceledAt: null, createdAt: NOW, updatedAt: NOW,
    ...overrides,
  };
}

function makeValidInput(overrides: Partial<RequestGuestPlayerInput> = {}): RequestGuestPlayerInput {
  return {
    fixtureId: "fixture-1", teamId: "team-1", playerId: "player-guest",
    requestedByUserId: "user-president", justification: "we need a guest",
    ...overrides,
  };
}

function makeMockFixtureRepo(): IFixtureRepository {
  return {
    create: vi.fn(), findById: vi.fn().mockResolvedValue(makeFixture()),
    findAllByMatchday: vi.fn().mockResolvedValue([]),
    findByTeamsInMatchday: vi.fn().mockResolvedValue(null),
    findAllPlayedBySeason: vi.fn().mockResolvedValue([]),
    markAsPlayed: vi.fn(),
  };
}

function makeMockPlayerRepo(): IPlayerRepository {
  return {
    create: vi.fn(), findById: vi.fn().mockResolvedValue(makePlayer()),
    findByUserId: vi.fn().mockResolvedValue(null),
    findAll: vi.fn().mockResolvedValue([]),
  };
}

function makeMockUserRepo() {
  return { findById: vi.fn().mockResolvedValue({ id: "user-president" }) } as unknown as IUserRepository;
}

function makeMockMembershipRepo(): IMembershipRepository {
  return {
    create: vi.fn(), findById: vi.fn().mockResolvedValue(null),
    findActiveRegularByPlayerAndTeam: vi.fn().mockResolvedValue(null),
    findActiveRegularByPlayerInSeason: vi.fn().mockResolvedValue(null),
    findActiveGuestByPlayerAndFixture: vi.fn().mockResolvedValue(null),
    findActiveGuestByTeamAndFixture: vi.fn().mockResolvedValue(null),
    findAllActiveByTeamAndSeason: vi.fn().mockResolvedValue([]),
    updateToRemoved: vi.fn(),
    findEligibleMembership: vi.fn().mockResolvedValue(null),
  };
}

function makeMockGuestRequestRepo(): IGuestRequestRepository {
  return {
    create: vi.fn().mockResolvedValue(makeGuestRequest()),
    findById: vi.fn().mockResolvedValue(null),
    findPendingOrApprovedByTeamAndFixture: vi.fn().mockResolvedValue(null),
    findAllByFixture: vi.fn().mockResolvedValue([]),
    approveAndCreateMembership: vi.fn(),
    reject: vi.fn(),
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("requestGuestPlayer", () => {
  let fixtureRepo: IFixtureRepository;
  let playerRepo: IPlayerRepository;
  let userRepo: IUserRepository;
  let membershipRepo: IMembershipRepository;
  let guestRequestRepo: IGuestRequestRepository;

  beforeEach(() => {
    fixtureRepo = makeMockFixtureRepo();
    playerRepo = makeMockPlayerRepo();
    userRepo = makeMockUserRepo();
    membershipRepo = makeMockMembershipRepo();
    guestRequestRepo = makeMockGuestRequestRepo();
  });

  const run = (input?: Partial<RequestGuestPlayerInput>) =>
    requestGuestPlayer(fixtureRepo, playerRepo, userRepo, membershipRepo, guestRequestRepo, makeValidInput(input));

  it("creates a PENDING guest request when all rules pass", async () => {
    const result = await run();
    expect(guestRequestRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        fixtureId: "fixture-1", teamId: "team-1", playerId: "player-guest",
        seasonId: "season-1",
      })
    );
    expect(result.status).toBe("PENDING");
  });

  it("throws FixtureNotFoundError when fixture does not exist", async () => {
    (fixtureRepo.findById as MockedFunction<IFixtureRepository["findById"]>).mockResolvedValue(null);
    await expect(run()).rejects.toThrow(FixtureNotFoundError);
    expect(guestRequestRepo.create).not.toHaveBeenCalled();
  });

  it("throws FixtureNotOpenForGuestsError when fixture is already PLAYED", async () => {
    (fixtureRepo.findById as MockedFunction<IFixtureRepository["findById"]>)
      .mockResolvedValue(makeFixture({ status: "PLAYED" }));
    await expect(run()).rejects.toThrow(FixtureNotOpenForGuestsError);
    expect(guestRequestRepo.create).not.toHaveBeenCalled();
  });

  it("throws GuestNotAllowedInPlayoffError when fixture is a playoff stage", async () => {
    (fixtureRepo.findById as MockedFunction<IFixtureRepository["findById"]>)
      .mockResolvedValue(makeFixture({ stage: "SEMIFINAL" }));
    await expect(run()).rejects.toThrow(GuestNotAllowedInPlayoffError);
    expect(guestRequestRepo.create).not.toHaveBeenCalled();
  });

  it("throws TeamNotInFixtureError when team does not play in the fixture", async () => {
    await expect(run({ teamId: "unrelated-team" })).rejects.toThrow(TeamNotInFixtureError);
    expect(guestRequestRepo.create).not.toHaveBeenCalled();
  });

  it("throws PlayerNotFoundError when player does not exist", async () => {
    (playerRepo.findById as MockedFunction<IPlayerRepository["findById"]>).mockResolvedValue(null);
    await expect(run()).rejects.toThrow(PlayerNotFoundError);
    expect(guestRequestRepo.create).not.toHaveBeenCalled();
  });

  it("throws GuestRequestAlreadyExistsError when a pending/approved request exists for same team+fixture", async () => {
    (guestRequestRepo.findPendingOrApprovedByTeamAndFixture as MockedFunction<IGuestRequestRepository["findPendingOrApprovedByTeamAndFixture"]>)
      .mockResolvedValue(makeGuestRequest());
    await expect(run()).rejects.toThrow(GuestRequestAlreadyExistsError);
    expect(guestRequestRepo.create).not.toHaveBeenCalled();
  });

  it("throws PlayerAlreadyRegularMemberError when the player is already a regular member of the team", async () => {
    (membershipRepo.findActiveRegularByPlayerAndTeam as MockedFunction<IMembershipRepository["findActiveRegularByPlayerAndTeam"]>)
      .mockResolvedValue(makeMembership());
    await expect(run()).rejects.toThrow(PlayerAlreadyRegularMemberError);
    expect(guestRequestRepo.create).not.toHaveBeenCalled();
  });

  it("allows away team to request a guest", async () => {
    const result = await run({ teamId: "team-2" });
    expect(guestRequestRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ teamId: "team-2" })
    );
    expect(result.status).toBe("PENDING");
  });
});
