import { FixtureNotFoundError } from "../../../fixtures/domain/errors/fixtureErrors";
import type { IFixtureRepository } from "../../../fixtures/infrastructure/repositories/fixtureRepository";
import { UserNotFoundError } from "../../../users/domain/errors/userErrors";
import type { IUserRepository } from "../../../users/infrastructure/repositories/userRepository";
import type { GuestApprovalRequest } from "../../domain/guestRequest";
import type { IMembershipRepository } from "../../infrastructure/repositories/membershipRepository";
import type { IGuestRequestRepository } from "../../infrastructure/repositories/guestRequestRepository";
import {
  FixtureNotOpenForGuestsError,
  GuestNotAllowedInPlayoffError,
  GuestRequestAlreadyExistsError,
  GuestRequestNotFoundError,
  GuestRequestNotPendingError,
} from "../../domain/errors/rosterErrors";

export type ApproveGuestPlayerInput = {
  requestId: string;
  decidedByUserId: string;
  approved: boolean;
  decisionNotes?: string;
};

const OPEN_FOR_GUESTS: ReadonlySet<string> = new Set(["SCHEDULED", "READY"]);

export async function approveGuestPlayer(
  guestRequestRepo: IGuestRequestRepository,
  membershipRepo: IMembershipRepository,
  fixtureRepo: IFixtureRepository,
  userRepo: IUserRepository,
  input: ApproveGuestPlayerInput
): Promise<GuestApprovalRequest> {
  // Rule 1: request must exist
  const guestRequest = await guestRequestRepo.findById(input.requestId);
  if (guestRequest === null) throw new GuestRequestNotFoundError(input.requestId);

  // Rule 2: request must be PENDING
  if (guestRequest.status !== "PENDING") {
    throw new GuestRequestNotPendingError(input.requestId, guestRequest.status);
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

  // Rejection — simple, no side effects
  if (!input.approved) {
    return guestRequestRepo.reject(input.requestId, meta);
  }

  // Approval — re-validate current state before persisting
  const fixture = await fixtureRepo.findById(guestRequest.fixtureId);
  if (fixture === null) throw new FixtureNotFoundError(guestRequest.fixtureId);

  if (!OPEN_FOR_GUESTS.has(fixture.status)) {
    throw new FixtureNotOpenForGuestsError(guestRequest.fixtureId, fixture.status);
  }

  if (fixture.stage !== "REGULAR") {
    throw new GuestNotAllowedInPlayoffError();
  }

  // Re-check: no active guest membership already created for this team+fixture slot
  const activeGuest = await membershipRepo.findActiveGuestByTeamAndFixture(
    guestRequest.teamId,
    guestRequest.fixtureId
  );
  if (activeGuest !== null) {
    throw new GuestRequestAlreadyExistsError(guestRequest.teamId, guestRequest.fixtureId);
  }

  // effectiveFrom = fixture.scheduledAt (regla temporal oficial)
  const { request: updated } = await guestRequestRepo.approveAndCreateMembership(
    input.requestId,
    meta,
    {
      seasonId: guestRequest.seasonId,
      fixtureId: guestRequest.fixtureId,
      teamId: guestRequest.teamId,
      playerId: guestRequest.playerId,
      type: "GUEST",
      status: "ACTIVE",
      effectiveFrom: fixture.scheduledAt,
      approvedByUserId: input.decidedByUserId,
      approvalNotes: input.decisionNotes,
    }
  );
  return updated;
}
