import { UserNotFoundError } from "../../../users/domain/errors/userErrors";
import type { IUserRepository } from "../../../users/infrastructure/repositories/userRepository";
import type { RosterChangeRequest } from "../../domain/rosterChange";
import type { IMembershipRepository } from "../../infrastructure/repositories/membershipRepository";
import type { IRosterChangeRepository } from "../../infrastructure/repositories/rosterChangeRepository";
import {
  PlayerAlreadyRegularMemberError,
  PlayerNotRegularMemberError,
  PlayerRegularInAnotherTeamError,
  RosterChangeRequestNotFoundError,
  RosterChangeRequestNotPendingError,
} from "../../domain/errors/rosterErrors";

export type ApproveRosterChangeInput = {
  requestId: string;
  decidedByUserId: string;
  approved: boolean;
  decisionNotes?: string;
};

export async function approveRosterChange(
  rosterChangeRepo: IRosterChangeRepository,
  membershipRepo: IMembershipRepository,
  userRepo: IUserRepository,
  input: ApproveRosterChangeInput
): Promise<RosterChangeRequest> {
  // Rule 1: request must exist
  const request = await rosterChangeRepo.findById(input.requestId);
  if (request === null) throw new RosterChangeRequestNotFoundError(input.requestId);

  // Rule 2: request must be PENDING
  if (request.status !== "PENDING") {
    throw new RosterChangeRequestNotPendingError(input.requestId, request.status);
  }

  // Rule 3: deciding user must exist
  // TODO: verify user has ADMIN role (requires auth)
  const user = await userRepo.findById(input.decidedByUserId);
  if (user === null) throw new UserNotFoundError(input.decidedByUserId);

  const meta = {
    decidedByUserId: input.decidedByUserId,
    decidedAt: new Date(),
    decisionNotes: input.decisionNotes,
  };

  // Rejection — no domain side effects needed
  if (!input.approved) {
    return rosterChangeRepo.reject(input.requestId, meta);
  }

  // Approval — re-validate domain rules (state may have changed since proposal)
  if (request.actionType === "ADD_REGULAR") {
    const inTeam = await membershipRepo.findActiveRegularByPlayerAndTeam(
      request.playerId,
      request.teamId
    );
    if (inTeam !== null) {
      throw new PlayerAlreadyRegularMemberError(request.playerId, request.teamId);
    }

    const inSeason = await membershipRepo.findActiveRegularByPlayerInSeason(
      request.playerId,
      request.seasonId
    );
    if (inSeason !== null) {
      throw new PlayerRegularInAnotherTeamError(request.playerId, request.seasonId);
    }

    const { request: updated } = await rosterChangeRepo.approveAndCreateMembership(
      input.requestId,
      meta,
      {
        seasonId: request.seasonId,
        teamId: request.teamId,
        playerId: request.playerId,
        type: "REGULAR",
        status: "ACTIVE",
        effectiveFrom: request.effectiveFrom,
        approvedByUserId: input.decidedByUserId,
        approvalNotes: input.decisionNotes,
      }
    );
    return updated;
  } else {
    // REMOVE_REGULAR — re-check active membership still exists
    const activeMembership = await membershipRepo.findActiveRegularByPlayerAndTeam(
      request.playerId,
      request.teamId
    );
    if (activeMembership === null) {
      throw new PlayerNotRegularMemberError(request.playerId, request.teamId);
    }

    const { request: updated } = await rosterChangeRepo.approveAndRemoveMembership(
      input.requestId,
      activeMembership.id,
      request.effectiveFrom, // effectiveTo = when the removal takes effect
      meta
    );
    return updated;
  }
}
