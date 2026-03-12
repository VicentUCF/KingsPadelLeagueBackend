import { describe, it, expect, vi, beforeEach } from "vitest";
import type { MockedFunction } from "vitest";
import { proposeRosterChange, type ProposeRosterChangeInput } from "../proposeRosterChange";
import type { ISeasonRepository } from "../../../../seasons/infrastructure/repositories/seasonRepository";
import type { ITeamRepository } from "../../../../teams/infrastructure/repositories/teamRepository";
import type { IPlayerRepository } from "../../../../players/infrastructure/repositories/playerRepository";
import type { IUserRepository } from "../../../../users/infrastructure/repositories/userRepository";
import type { IMembershipRepository } from "../../../infrastructure/repositories/membershipRepository";
import type { IRosterChangeRepository } from "../../../infrastructure/repositories/rosterChangeRepository";
import type { Season } from "../../../../seasons/domain/season";
import type { Team } from "../../../../teams/domain/team";
import type { Player } from "../../../../players/domain/player";
import type { TeamMembership } from "../../../domain/membership";
import type { RosterChangeRequest } from "../../../domain/rosterChange";
import { SeasonNotFoundError } from "../../../../seasons/domain/errors/seasonErrors";
import { TeamNotFoundError } from "../../../../teams/domain/errors/teamErrors";
import { PlayerNotFoundError } from "../../../../players/domain/errors/playerErrors";
import {
  PendingRosterChangeExistsError,
  PlayerAlreadyRegularMemberError,
  PlayerNotRegularMemberError,
  PlayerRegularInAnotherTeamError,
  SeasonNotActiveError,
} from "../../../domain/errors/rosterErrors";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const NOW = new Date("2025-03-01T00:00:00.000Z");

function makeSeason(overrides: Partial<Season> = {}): Season {
  return {
    id: "season-1", name: "S1", slug: "s1", year: 2025, status: "ACTIVE",
    startsAt: NOW, endsAt: null, version: 1,
    createdAt: NOW, updatedAt: NOW, archivedAt: null,
    ...overrides,
  };
}

function makeTeam(overrides: Partial<Team> = {}): Team {
  return {
    id: "team-1", seasonId: "season-1", name: "T1", slug: "t1", shortName: "T1",
    description: null, logoUrl: null, primaryColor: null, secondaryColor: null,
    isActive: true, version: 1, createdAt: NOW, updatedAt: NOW, archivedAt: null,
    ...overrides,
  };
}

function makePlayer(overrides: Partial<Player> = {}): Player {
  return {
    id: "player-1", userId: null, firstName: "Juan", lastName: "Gomez",
    nickName: null, fullName: null, profileImageUrl: null, birthDate: null,
    dominantSide: null, bio: null, isActive: true, createdAt: NOW, updatedAt: NOW,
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

function makeRosterChangeRequest(overrides: Partial<RosterChangeRequest> = {}): RosterChangeRequest {
  return {
    id: "rcr-1", seasonId: "season-1", teamId: "team-1", playerId: "player-1",
    actionType: "ADD_REGULAR", requestedByUserId: "user-1",
    justification: "needed", effectiveFrom: NOW, status: "PENDING",
    decidedByUserId: null, decidedAt: null, decisionNotes: null,
    canceledAt: null, createdAt: NOW, updatedAt: NOW,
    ...overrides,
  };
}

function makeValidInput(overrides: Partial<ProposeRosterChangeInput> = {}): ProposeRosterChangeInput {
  return {
    teamId: "team-1", playerId: "player-1", actionType: "ADD_REGULAR",
    requestedByUserId: "user-1", justification: "needed", effectiveFrom: NOW,
    ...overrides,
  };
}

function makeMockSeasonRepo(): ISeasonRepository {
  return {
    create: vi.fn(), findById: vi.fn().mockResolvedValue(makeSeason()),
    findBySlug: vi.fn().mockResolvedValue(null),
    findActive: vi.fn().mockResolvedValue(null),
    findAll: vi.fn().mockResolvedValue([]),
    activateWithOptimisticLock: vi.fn(),
  };
}

function makeMockTeamRepo(): ITeamRepository {
  return {
    create: vi.fn(), findById: vi.fn().mockResolvedValue(makeTeam()),
    findByNameAndSeason: vi.fn().mockResolvedValue(null),
    findBySlugAndSeason: vi.fn().mockResolvedValue(null),
    findAllBySeason: vi.fn().mockResolvedValue([]),
    findAll: vi.fn().mockResolvedValue([]),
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
  return { findById: vi.fn().mockResolvedValue({ id: "user-1" }) } as unknown as IUserRepository;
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

function makeMockRosterChangeRepo(): IRosterChangeRepository {
  return {
    create: vi.fn().mockResolvedValue(makeRosterChangeRequest()),
    findById: vi.fn().mockResolvedValue(null),
    findPendingByPlayerAndTeam: vi.fn().mockResolvedValue(null),
    findAllByTeamAndSeason: vi.fn().mockResolvedValue([]),
    approveAndCreateMembership: vi.fn(),
    approveAndRemoveMembership: vi.fn(),
    reject: vi.fn(),
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("proposeRosterChange", () => {
  let teamRepo: ITeamRepository;
  let seasonRepo: ISeasonRepository;
  let playerRepo: IPlayerRepository;
  let userRepo: IUserRepository;
  let membershipRepo: IMembershipRepository;
  let rosterChangeRepo: IRosterChangeRepository;

  beforeEach(() => {
    teamRepo = makeMockTeamRepo();
    seasonRepo = makeMockSeasonRepo();
    playerRepo = makeMockPlayerRepo();
    userRepo = makeMockUserRepo();
    membershipRepo = makeMockMembershipRepo();
    rosterChangeRepo = makeMockRosterChangeRepo();
  });

  const run = (input?: Partial<ProposeRosterChangeInput>) =>
    proposeRosterChange(teamRepo, seasonRepo, playerRepo, userRepo, membershipRepo, rosterChangeRepo, makeValidInput(input));

  it("creates an ADD_REGULAR request when all rules pass", async () => {
    const result = await run();
    expect(rosterChangeRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ teamId: "team-1", playerId: "player-1", actionType: "ADD_REGULAR" })
    );
    expect(result.status).toBe("PENDING");
  });

  it("throws TeamNotFoundError when team does not exist", async () => {
    (teamRepo.findById as MockedFunction<ITeamRepository["findById"]>).mockResolvedValue(null);
    await expect(run()).rejects.toThrow(TeamNotFoundError);
    expect(rosterChangeRepo.create).not.toHaveBeenCalled();
  });

  it("throws SeasonNotFoundError when season does not exist", async () => {
    (seasonRepo.findById as MockedFunction<ISeasonRepository["findById"]>).mockResolvedValue(null);
    await expect(run()).rejects.toThrow(SeasonNotFoundError);
    expect(rosterChangeRepo.create).not.toHaveBeenCalled();
  });

  it("throws SeasonNotActiveError when season is DRAFT", async () => {
    (seasonRepo.findById as MockedFunction<ISeasonRepository["findById"]>)
      .mockResolvedValue(makeSeason({ status: "DRAFT" }));
    await expect(run()).rejects.toThrow(SeasonNotActiveError);
    expect(rosterChangeRepo.create).not.toHaveBeenCalled();
  });

  it("throws PlayerNotFoundError when player does not exist", async () => {
    (playerRepo.findById as MockedFunction<IPlayerRepository["findById"]>).mockResolvedValue(null);
    await expect(run()).rejects.toThrow(PlayerNotFoundError);
    expect(rosterChangeRepo.create).not.toHaveBeenCalled();
  });

  it("throws PendingRosterChangeExistsError when a pending request exists for same team+player+actionType", async () => {
    (rosterChangeRepo.findPendingByPlayerAndTeam as MockedFunction<IRosterChangeRepository["findPendingByPlayerAndTeam"]>)
      .mockResolvedValue(makeRosterChangeRequest());
    await expect(run()).rejects.toThrow(PendingRosterChangeExistsError);
    expect(rosterChangeRepo.create).not.toHaveBeenCalled();
  });

  it("throws PlayerAlreadyRegularMemberError (ADD) when player is already active in the team", async () => {
    (membershipRepo.findActiveRegularByPlayerAndTeam as MockedFunction<IMembershipRepository["findActiveRegularByPlayerAndTeam"]>)
      .mockResolvedValue(makeMembership());
    await expect(run({ actionType: "ADD_REGULAR" })).rejects.toThrow(PlayerAlreadyRegularMemberError);
    expect(rosterChangeRepo.create).not.toHaveBeenCalled();
  });

  it("throws PlayerRegularInAnotherTeamError (ADD) when player is active in another team", async () => {
    (membershipRepo.findActiveRegularByPlayerAndTeam as MockedFunction<IMembershipRepository["findActiveRegularByPlayerAndTeam"]>)
      .mockResolvedValue(null);
    (membershipRepo.findActiveRegularByPlayerInSeason as MockedFunction<IMembershipRepository["findActiveRegularByPlayerInSeason"]>)
      .mockResolvedValue(makeMembership({ teamId: "other-team" }));
    await expect(run({ actionType: "ADD_REGULAR" })).rejects.toThrow(PlayerRegularInAnotherTeamError);
    expect(rosterChangeRepo.create).not.toHaveBeenCalled();
  });

  it("throws PlayerNotRegularMemberError (REMOVE) when player has no active membership in team", async () => {
    await expect(run({ actionType: "REMOVE_REGULAR" })).rejects.toThrow(PlayerNotRegularMemberError);
    expect(rosterChangeRepo.create).not.toHaveBeenCalled();
  });

  it("creates a REMOVE_REGULAR request when player has an active membership", async () => {
    (membershipRepo.findActiveRegularByPlayerAndTeam as MockedFunction<IMembershipRepository["findActiveRegularByPlayerAndTeam"]>)
      .mockResolvedValue(makeMembership());
    (rosterChangeRepo.create as MockedFunction<IRosterChangeRepository["create"]>)
      .mockResolvedValue(makeRosterChangeRequest({ actionType: "REMOVE_REGULAR" }));

    const result = await run({ actionType: "REMOVE_REGULAR" });
    expect(result.actionType).toBe("REMOVE_REGULAR");
    expect(result.status).toBe("PENDING");
  });
});
