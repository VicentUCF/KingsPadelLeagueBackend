import { describe, it, expect, vi, beforeEach } from "vitest";
import type { MockedFunction } from "vitest";
import { assignTeamRole, type AssignTeamRoleInput } from "../assignTeamRole";
import type { ITeamRepository, ITeamRoleRepository } from "../../../infrastructure/repositories/teamRepository";
import type { IUserRepository } from "../../../../users/infrastructure/repositories/userRepository";
import type { Team, TeamRoleAssignment } from "../../../domain/team";
import {
  TeamNotFoundError,
  TeamRoleAlreadyAssignedError,
} from "../../../domain/errors/teamErrors";
import { UserNotFoundError } from "../../../../users/domain/errors/userErrors";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeTeam(overrides: Partial<Team> = {}): Team {
  return {
    id: "team-1",
    seasonId: "season-1",
    name: "Los Cracks",
    slug: "los-cracks",
    shortName: "LCK",
    description: null,
    logoUrl: null,
    primaryColor: null,
    secondaryColor: null,
    isActive: true,
    version: 1,
    createdAt: new Date("2025-01-01T00:00:00.000Z"),
    updatedAt: new Date("2025-01-01T00:00:00.000Z"),
    archivedAt: null,
    ...overrides,
  };
}

function makeRoleAssignment(overrides: Partial<TeamRoleAssignment> = {}): TeamRoleAssignment {
  return {
    id: "assignment-1",
    seasonId: "season-1",
    teamId: "team-1",
    userId: "user-1",
    role: "PRESIDENT",
    effectiveFrom: new Date("2025-01-01T00:00:00.000Z"),
    effectiveTo: null,
    createdAt: new Date("2025-01-01T00:00:00.000Z"),
    updatedAt: new Date("2025-01-01T00:00:00.000Z"),
    ...overrides,
  };
}

function makeValidInput(overrides: Partial<AssignTeamRoleInput> = {}): AssignTeamRoleInput {
  return {
    teamId: "team-1",
    userId: "user-1",
    role: "PRESIDENT",
    effectiveFrom: new Date("2025-01-01T00:00:00.000Z"),
    ...overrides,
  };
}

function makeMockTeamRepo(): ITeamRepository {
  return {
    create: vi.fn(),
    findById: vi.fn().mockResolvedValue(makeTeam()),
    findByNameAndSeason: vi.fn().mockResolvedValue(null),
    findBySlugAndSeason: vi.fn().mockResolvedValue(null),
    findAllBySeason: vi.fn().mockResolvedValue([]),
    findAll: vi.fn().mockResolvedValue([]),
  };
}

function makeMockTeamRoleRepo(): ITeamRoleRepository {
  return {
    create: vi.fn().mockResolvedValue(makeRoleAssignment()),
    findActiveRoleInTeam: vi.fn().mockResolvedValue(null),
    findAllForTeam: vi.fn().mockResolvedValue([]),
  };
}

function makeMockUserRepo() {
  return {
    findById: vi.fn().mockResolvedValue({ id: "user-1" }),
  } as unknown as IUserRepository;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("assignTeamRole", () => {
  let teamRepo: ITeamRepository;
  let teamRoleRepo: ITeamRoleRepository;
  let userRepo: IUserRepository;

  beforeEach(() => {
    teamRepo = makeMockTeamRepo();
    teamRoleRepo = makeMockTeamRoleRepo();
    userRepo = makeMockUserRepo();
  });

  it("assigns a role and derives seasonId from the team", async () => {
    const input = makeValidInput();
    const expectedAssignment = makeRoleAssignment();
    (teamRoleRepo.create as MockedFunction<ITeamRoleRepository["create"]>)
      .mockResolvedValue(expectedAssignment);

    const result = await assignTeamRole(teamRepo, teamRoleRepo, userRepo, input);

    expect(teamRoleRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        seasonId: "season-1",  // derived from team
        teamId: "team-1",
        userId: "user-1",
        role: "PRESIDENT",
      })
    );
    expect(result.role).toBe("PRESIDENT");
  });

  it("throws TeamNotFoundError when team does not exist", async () => {
    (teamRepo.findById as MockedFunction<ITeamRepository["findById"]>)
      .mockResolvedValue(null);

    await expect(
      assignTeamRole(teamRepo, teamRoleRepo, userRepo, makeValidInput())
    ).rejects.toThrow(TeamNotFoundError);

    expect(teamRoleRepo.create).not.toHaveBeenCalled();
  });

  it("throws UserNotFoundError when user does not exist", async () => {
    (userRepo.findById as MockedFunction<IUserRepository["findById"]>)
      .mockResolvedValue(null);

    await expect(
      assignTeamRole(teamRepo, teamRoleRepo, userRepo, makeValidInput())
    ).rejects.toThrow(UserNotFoundError);

    expect(teamRoleRepo.create).not.toHaveBeenCalled();
  });

  it("throws TeamRoleAlreadyAssignedError when role is already active in the team", async () => {
    (teamRoleRepo.findActiveRoleInTeam as MockedFunction<ITeamRoleRepository["findActiveRoleInTeam"]>)
      .mockResolvedValue(makeRoleAssignment());

    await expect(
      assignTeamRole(teamRepo, teamRoleRepo, userRepo, makeValidInput())
    ).rejects.toThrow(TeamRoleAlreadyAssignedError);

    expect(teamRoleRepo.create).not.toHaveBeenCalled();
  });
});
