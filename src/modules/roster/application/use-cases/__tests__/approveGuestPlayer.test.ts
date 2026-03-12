import { describe, it, expect, vi, beforeEach } from "vitest";
import type { MockedFunction } from "vitest";
import { approveGuestPlayer, type ApproveGuestPlayerInput } from "../approveGuestPlayer";
import type { IFixtureRepository } from "../../../../fixtures/infrastructure/repositories/fixtureRepository";
import type { IUserRepository } from "../../../../users/infrastructure/repositories/userRepository";
import type { IMembershipRepository } from "../../../infrastructure/repositories/membershipRepository";
import type { IGuestRequestRepository } from "../../../infrastructure/repositories/guestRequestRepository";
import type { Fixture } from "../../../../fixtures/domain/fixture";
import type { TeamMembership } from "../../../domain/membership";
import type { GuestApprovalRequest } from "../../../domain/guestRequest";
import {
  FixtureNotOpenForGuestsError,
  GuestNotAllowedInPlayoffError,
  GuestRequestAlreadyExistsError,
  GuestRequestNotFoundError,
  GuestRequestNotPendingError,
} from "../../../domain/errors/rosterErrors";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const NOW = new Date("2025-03-01T18:00:00.000Z");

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

function makeMembership(overrides: Partial<TeamMembership> = {}): TeamMembership {
  return {
    id: "mem-guest", seasonId: "season-1", teamId: "team-1", playerId: "player-guest",
    fixtureId: "fixture-1", type: "GUEST", status: "ACTIVE", effectiveFrom: NOW,
    effectiveTo: null, approvedByUserId: "user-admin", approvalNotes: null,
    removedAt: null, createdAt: NOW, updatedAt: NOW,
    ...overrides,
  };
}

function makeValidInput(overrides: Partial<ApproveGuestPlayerInput> = {}): ApproveGuestPlayerInput {
  return { requestId: "gr-1", decidedByUserId: "user-admin", approved: true, ...overrides };
}

function makeMockGuestRequestRepo(): IGuestRequestRepository {
  return {
    create: vi.fn(),
    findById: vi.fn().mockResolvedValue(makeGuestRequest()),
    findPendingOrApprovedByTeamAndFixture: vi.fn().mockResolvedValue(null),
    findAllByFixture: vi.fn().mockResolvedValue([]),
    approveAndCreateMembership: vi.fn().mockResolvedValue({
      request: makeGuestRequest({ status: "APPROVED", decidedByUserId: "user-admin" }),
      membership: makeMembership(),
    }),
    reject: vi.fn().mockResolvedValue(makeGuestRequest({ status: "REJECTED" })),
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

function makeMockUserRepo() {
  return { findById: vi.fn().mockResolvedValue({ id: "user-admin" }) } as unknown as IUserRepository;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("approveGuestPlayer", () => {
  let guestRequestRepo: IGuestRequestRepository;
  let membershipRepo: IMembershipRepository;
  let fixtureRepo: IFixtureRepository;
  let userRepo: IUserRepository;

  beforeEach(() => {
    guestRequestRepo = makeMockGuestRequestRepo();
    membershipRepo = makeMockMembershipRepo();
    fixtureRepo = makeMockFixtureRepo();
    userRepo = makeMockUserRepo();
  });

  const run = (input?: Partial<ApproveGuestPlayerInput>) =>
    approveGuestPlayer(guestRequestRepo, membershipRepo, fixtureRepo, userRepo, makeValidInput(input));

  it("approves request and creates GUEST membership with fixture.scheduledAt as effectiveFrom", async () => {
    const result = await run({ approved: true });

    expect(guestRequestRepo.approveAndCreateMembership).toHaveBeenCalledWith(
      "gr-1",
      expect.objectContaining({ decidedByUserId: "user-admin" }),
      expect.objectContaining({ type: "GUEST", status: "ACTIVE", effectiveFrom: NOW, fixtureId: "fixture-1" })
    );
    expect(result.status).toBe("APPROVED");
  });

  it("rejects request without creating any membership", async () => {
    const result = await run({ approved: false });

    expect(guestRequestRepo.reject).toHaveBeenCalledWith(
      "gr-1",
      expect.objectContaining({ decidedByUserId: "user-admin" })
    );
    expect(guestRequestRepo.approveAndCreateMembership).not.toHaveBeenCalled();
    expect(result.status).toBe("REJECTED");
  });

  it("throws GuestRequestNotFoundError when request does not exist", async () => {
    (guestRequestRepo.findById as MockedFunction<IGuestRequestRepository["findById"]>)
      .mockResolvedValue(null);
    await expect(run()).rejects.toThrow(GuestRequestNotFoundError);
    expect(guestRequestRepo.approveAndCreateMembership).not.toHaveBeenCalled();
  });

  it("throws GuestRequestNotPendingError when request is already decided", async () => {
    (guestRequestRepo.findById as MockedFunction<IGuestRequestRepository["findById"]>)
      .mockResolvedValue(makeGuestRequest({ status: "APPROVED" }));
    await expect(run()).rejects.toThrow(GuestRequestNotPendingError);
  });

  it("throws FixtureNotOpenForGuestsError on approve if fixture is now PLAYED", async () => {
    (fixtureRepo.findById as MockedFunction<IFixtureRepository["findById"]>)
      .mockResolvedValue(makeFixture({ status: "PLAYED" }));
    await expect(run({ approved: true })).rejects.toThrow(FixtureNotOpenForGuestsError);
    expect(guestRequestRepo.approveAndCreateMembership).not.toHaveBeenCalled();
  });

  it("throws GuestNotAllowedInPlayoffError on approve if fixture stage changed to playoff", async () => {
    (fixtureRepo.findById as MockedFunction<IFixtureRepository["findById"]>)
      .mockResolvedValue(makeFixture({ stage: "FINAL" }));
    await expect(run({ approved: true })).rejects.toThrow(GuestNotAllowedInPlayoffError);
    expect(guestRequestRepo.approveAndCreateMembership).not.toHaveBeenCalled();
  });

  it("throws GuestRequestAlreadyExistsError when an active guest already exists for the slot", async () => {
    (membershipRepo.findActiveGuestByTeamAndFixture as MockedFunction<IMembershipRepository["findActiveGuestByTeamAndFixture"]>)
      .mockResolvedValue(makeMembership());
    await expect(run({ approved: true })).rejects.toThrow(GuestRequestAlreadyExistsError);
    expect(guestRequestRepo.approveAndCreateMembership).not.toHaveBeenCalled();
  });
});
