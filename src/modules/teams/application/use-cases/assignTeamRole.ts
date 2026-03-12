import { UserNotFoundError } from "../../../users/domain/errors/userErrors";
import type { IUserRepository } from "../../../users/infrastructure/repositories/userRepository";
import type { TeamRole, TeamRoleAssignment } from "../../domain/team";
import {
  TeamNotFoundError,
  TeamRoleAlreadyAssignedError,
} from "../../domain/errors/teamErrors";
import type {
  ITeamRepository,
  ITeamRoleRepository,
} from "../../infrastructure/repositories/teamRepository";

export type AssignTeamRoleInput = {
  teamId: string;
  userId: string;
  role: TeamRole;
  effectiveFrom: Date;
  effectiveTo?: Date;
};

export async function assignTeamRole(
  teamRepo: ITeamRepository,
  teamRoleRepo: ITeamRoleRepository,
  userRepo: IUserRepository,
  input: AssignTeamRoleInput
): Promise<TeamRoleAssignment> {
  // Rule 1: team must exist
  const team = await teamRepo.findById(input.teamId);
  if (team === null) {
    throw new TeamNotFoundError(input.teamId);
  }

  // Rule 2: user must exist
  const user = await userRepo.findById(input.userId);
  if (user === null) {
    throw new UserNotFoundError(input.userId);
  }

  // Rule 3: the role must not already be actively assigned in this team
  // (effectiveTo IS NULL OR effectiveTo > now)
  const existingAssignment = await teamRoleRepo.findActiveRoleInTeam(
    input.teamId,
    input.role
  );
  if (existingAssignment !== null) {
    throw new TeamRoleAlreadyAssignedError(input.teamId, input.role);
  }

  return teamRoleRepo.create({
    seasonId: team.seasonId,
    teamId: input.teamId,
    userId: input.userId,
    role: input.role,
    effectiveFrom: input.effectiveFrom,
    effectiveTo: input.effectiveTo,
  });
}
