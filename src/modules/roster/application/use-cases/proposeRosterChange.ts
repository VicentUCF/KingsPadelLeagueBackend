import { SeasonNotFoundError } from "../../../seasons/domain/errors/seasonErrors";
import type { ISeasonRepository } from "../../../seasons/infrastructure/repositories/seasonRepository";
import { TeamNotFoundError } from "../../../teams/domain/errors/teamErrors";
import type { ITeamRepository } from "../../../teams/infrastructure/repositories/teamRepository";
import { PlayerNotFoundError } from "../../../players/domain/errors/playerErrors";
import type { IPlayerRepository } from "../../../players/infrastructure/repositories/playerRepository";
import { UserNotFoundError } from "../../../users/domain/errors/userErrors";
import type { IUserRepository } from "../../../users/infrastructure/repositories/userRepository";
import type { RosterChangeActionType, RosterChangeRequest } from "../../domain/rosterChange";
import type { IMembershipRepository } from "../../infrastructure/repositories/membershipRepository";
import type { IRosterChangeRepository } from "../../infrastructure/repositories/rosterChangeRepository";
import {
  PendingRosterChangeExistsError,
  PlayerAlreadyRegularMemberError,
  PlayerNotRegularMemberError,
  PlayerRegularInAnotherTeamError,
  SeasonNotActiveError,
} from "../../domain/errors/rosterErrors";

export type ProposeRosterChangeInput = {
  teamId: string;
  playerId: string;
  actionType: RosterChangeActionType;
  requestedByUserId: string;
  justification: string;
  effectiveFrom: Date;
};

export async function proposeRosterChange(
  teamRepo: ITeamRepository,
  seasonRepo: ISeasonRepository,
  playerRepo: IPlayerRepository,
  userRepo: IUserRepository,
  membershipRepo: IMembershipRepository,
  rosterChangeRepo: IRosterChangeRepository,
  input: ProposeRosterChangeInput
): Promise<RosterChangeRequest> {
  // Rule 1: team must exist
  const team = await teamRepo.findById(input.teamId);
  if (team === null) throw new TeamNotFoundError(input.teamId);

  // Rule 2: season must exist and be ACTIVE
  const season = await seasonRepo.findById(team.seasonId);
  if (season === null) throw new SeasonNotFoundError(team.seasonId);
  if (season.status !== "ACTIVE") throw new SeasonNotActiveError(team.seasonId);

  // Rule 3: player must exist
  const player = await playerRepo.findById(input.playerId);
  if (player === null) throw new PlayerNotFoundError(input.playerId);

  // Rule 4: requestedByUser must exist
  // TODO: verify user has PRESIDENT role for this team (requires auth)
  const user = await userRepo.findById(input.requestedByUserId);
  if (user === null) throw new UserNotFoundError(input.requestedByUserId);

  // Rule 5: no pending request for the same team+player+actionType
  const existingPending = await rosterChangeRepo.findPendingByPlayerAndTeam(
    input.playerId,
    input.teamId,
    input.actionType
  );
  if (existingPending !== null) {
    throw new PendingRosterChangeExistsError(input.playerId, input.teamId, input.actionType);
  }

  // Rule 6: action-specific membership checks
  if (input.actionType === "ADD_REGULAR") {
    // Player must not already be active in this team
    const inTeam = await membershipRepo.findActiveRegularByPlayerAndTeam(
      input.playerId,
      input.teamId
    );
    if (inTeam !== null) {
      throw new PlayerAlreadyRegularMemberError(input.playerId, input.teamId);
    }

    // Player must not be active in another team this season
    const inSeason = await membershipRepo.findActiveRegularByPlayerInSeason(
      input.playerId,
      team.seasonId
    );
    if (inSeason !== null) {
      throw new PlayerRegularInAnotherTeamError(input.playerId, team.seasonId);
    }
  } else {
    // REMOVE_REGULAR: player must have an active membership to remove
    const activeMembership = await membershipRepo.findActiveRegularByPlayerAndTeam(
      input.playerId,
      input.teamId
    );
    if (activeMembership === null) {
      throw new PlayerNotRegularMemberError(input.playerId, input.teamId);
    }
  }

  return rosterChangeRepo.create({
    seasonId: team.seasonId,
    teamId: input.teamId,
    playerId: input.playerId,
    actionType: input.actionType,
    requestedByUserId: input.requestedByUserId,
    justification: input.justification,
    effectiveFrom: input.effectiveFrom,
  });
}
