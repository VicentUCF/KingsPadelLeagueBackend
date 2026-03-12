import { describe, it, expect, vi, beforeEach } from "vitest";
import type { MockedFunction } from "vitest";
import { approveRosterChange, type ApproveRosterChangeInput } from "../approveRosterChange";
import type { IUserRepository } from "../../../../users/infrastructure/repositories/userRepository";
import type { IMembershipRepository } from "../../../infrastructure/repositories/membershipRepository";
import type { IRosterChangeRepository } from "../../../infrastructure/repositories/rosterChangeRepository";
import type { TeamMembership } from "../../../domain/membership";
import type { RosterChangeRequest } from "../../../domain/rosterChange";
import {
  PlayerAlreadyRegularMemberError,
  PlayerNotRegularMemberError,
  PlayerRegularInAnotherTeamError,
  RosterChangeRequestNotFoundError,
  RosterChangeRequestNotPendingError,
} from "../../../domain/errors/rosterErrors";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const NOW = new Date("2025-03-01T00:00:00.000Z");

function makeRequest(overrides: Partial<RosterChangeRequest> = {}): RosterChangeRequest {
  return {
    id: "rcr-1", seasonId: "season-1", teamId: "team-1", playerId: "player-1",
    actionType: "ADD_REGULAR", requestedByUserId: "user-president",
    justification: "needed", effectiveFrom: NOW, status: "PENDING",
    decidedByUserId: null, decidedAt: null, decisionNotes: null,
    canceledAt: null, createdAt: NOW, updatedAt: NOW,
    ...overrides,
  };
}

function makeMembership(overrides: Partial<TeamMembership> = {}): TeamMembership {
  return {
    id: "mem-1", seasonId: "season-1", teamId: "team-1", playerId: "player-1",
    fixtureId: null, type: "REGULAR", status: "ACTIVE", effectiveFrom: NOW,
    effectiveTo: null, approvedByUserId: null, approvalNotes: null,
    removedAt: null, createdAt: NOW, updatedAt: NOW,
    ...overrides,
  };
}

function makeValidInput(overrides: Partial<ApproveRosterChangeInput> = {}): ApproveRosterChangeInput {
  return { requestId: "rcr-1", decidedByUserId: "user-admin", approved: true, ...overrides };
}

function makeMockRosterChangeRepo(overrides: Partial<IRosterChangeRepository> = {}): IRosterChangeRepository {
  return {
    create: vi.fn(),
    findById: vi.fn().mockResolvedValue(makeRequest()),
    findPendingByPlayerAndTeam: vi.fn().mockResolvedValue(null),
    findAllByTeamAndSeason: vi.fn().mockResolvedValue([]),
    approveAndCreateMembership: vi.fn().mockResolvedValue({
      request: makeRequest({ status: "APPROVED", decidedByUserId: "user-admin" }),
      membership: makeMembership(),
    }),
    approveAndRemoveMembership: vi.fn().mockResolvedValue({
      request: makeRequest({ status: "APPROVED", decidedByUserId: "user-admin" }),
      membership: makeMembership({ status: "REMOVED" }),
    }),
    reject: vi.fn().mockResolvedValue(makeRequest({ status: "REJECTED" })),
    ...overrides,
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

describe("approveRosterChange", () => {
  let rosterChangeRepo: IRosterChangeRepository;
  let membershipRepo: IMembershipRepository;
  let userRepo: IUserRepository;

  beforeEach(() => {
    rosterChangeRepo = makeMockRosterChangeRepo();
    membershipRepo = makeMockMembershipRepo();
    userRepo = makeMockUserRepo();
  });

  const run = (input?: Partial<ApproveRosterChangeInput>) =>
    approveRosterChange(rosterChangeRepo, membershipRepo, userRepo, makeValidInput(input));

  it("approves ADD_REGULAR and creates membership atomically", async () => {
    const result = await run({ approved: true });

    expect(membershipRepo.findActiveRegularByPlayerAndTeam).toHaveBeenCalled();
    expect(rosterChangeRepo.approveAndCreateMembership).toHaveBeenCalledWith(
      "rcr-1",
      expect.objectContaining({ decidedByUserId: "user-admin" }),
      expect.objectContaining({ type: "REGULAR", status: "ACTIVE", teamId: "team-1" })
    );
    expect(result.status).toBe("APPROVED");
  });

  it("rejects request without creating any membership", async () => {
    const result = await run({ approved: false });

    expect(rosterChangeRepo.reject).toHaveBeenCalledWith(
      "rcr-1",
      expect.objectContaining({ decidedByUserId: "user-admin" })
    );
    expect(rosterChangeRepo.approveAndCreateMembership).not.toHaveBeenCalled();
    expect(result.status).toBe("REJECTED");
  });

  it("throws RosterChangeRequestNotFoundError when request does not exist", async () => {
    (rosterChangeRepo.findById as MockedFunction<IRosterChangeRepository["findById"]>)
      .mockResolvedValue(null);
    await expect(run()).rejects.toThrow(RosterChangeRequestNotFoundError);
    expect(rosterChangeRepo.approveAndCreateMembership).not.toHaveBeenCalled();
  });

  it("throws RosterChangeRequestNotPendingError when request is already APPROVED", async () => {
    (rosterChangeRepo.findById as MockedFunction<IRosterChangeRepository["findById"]>)
      .mockResolvedValue(makeRequest({ status: "APPROVED" }));
    await expect(run()).rejects.toThrow(RosterChangeRequestNotPendingError);
  });

  it("throws PlayerAlreadyRegularMemberError on approve ADD if state changed since proposal", async () => {
    (membershipRepo.findActiveRegularByPlayerAndTeam as MockedFunction<IMembershipRepository["findActiveRegularByPlayerAndTeam"]>)
      .mockResolvedValue(makeMembership()); // player was added in the meantime
    await expect(run({ approved: true })).rejects.toThrow(PlayerAlreadyRegularMemberError);
    expect(rosterChangeRepo.approveAndCreateMembership).not.toHaveBeenCalled();
  });

  it("throws PlayerRegularInAnotherTeamError on approve ADD if player joined another team", async () => {
    (membershipRepo.findActiveRegularByPlayerInSeason as MockedFunction<IMembershipRepository["findActiveRegularByPlayerInSeason"]>)
      .mockResolvedValue(makeMembership({ teamId: "other-team" }));
    await expect(run({ approved: true })).rejects.toThrow(PlayerRegularInAnotherTeamError);
  });

  it("approves REMOVE_REGULAR and removes the active membership", async () => {
    (rosterChangeRepo.findById as MockedFunction<IRosterChangeRepository["findById"]>)
      .mockResolvedValue(makeRequest({ actionType: "REMOVE_REGULAR" }));
    (membershipRepo.findActiveRegularByPlayerAndTeam as MockedFunction<IMembershipRepository["findActiveRegularByPlayerAndTeam"]>)
      .mockResolvedValue(makeMembership());

    const result = await run({ approved: true });

    expect(rosterChangeRepo.approveAndRemoveMembership).toHaveBeenCalledWith(
      "rcr-1", "mem-1", expect.any(Date),
      expect.objectContaining({ decidedByUserId: "user-admin" })
    );
    expect(result.status).toBe("APPROVED");
  });

  it("throws PlayerNotRegularMemberError on approve REMOVE if player is no longer in team", async () => {
    (rosterChangeRepo.findById as MockedFunction<IRosterChangeRepository["findById"]>)
      .mockResolvedValue(makeRequest({ actionType: "REMOVE_REGULAR" }));
    // findActiveRegularByPlayerAndTeam returns null (player already removed)
    await expect(run({ approved: true })).rejects.toThrow(PlayerNotRegularMemberError);
    expect(rosterChangeRepo.approveAndRemoveMembership).not.toHaveBeenCalled();
  });
});
