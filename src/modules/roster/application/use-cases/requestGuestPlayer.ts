import { FixtureNotFoundError } from "../../../fixtures/domain/errors/fixtureErrors";
import type { IFixtureRepository } from "../../../fixtures/infrastructure/repositories/fixtureRepository";
import { PlayerNotFoundError } from "../../../players/domain/errors/playerErrors";
import type { IPlayerRepository } from "../../../players/infrastructure/repositories/playerRepository";
import { UserNotFoundError } from "../../../users/domain/errors/userErrors";
import type { IUserRepository } from "../../../users/infrastructure/repositories/userRepository";
import type { GuestApprovalRequest } from "../../domain/guestRequest";
import type { IMembershipRepository } from "../../infrastructure/repositories/membershipRepository";
import type { IGuestRequestRepository } from "../../infrastructure/repositories/guestRequestRepository";
import {
  FixtureNotOpenForGuestsError,
  GuestNotAllowedInPlayoffError,
  GuestRequestAlreadyExistsError,
  PlayerAlreadyRegularMemberError,
  TeamNotInFixtureError,
} from "../../domain/errors/rosterErrors";

export type RequestGuestPlayerInput = {
  fixtureId: string;
  teamId: string;
  playerId: string;
  requestedByUserId: string;
  justification: string;
};

/** Fixture statuses that still allow guest requests */
const OPEN_FOR_GUESTS: ReadonlySet<string> = new Set(["SCHEDULED", "READY"]);

export async function requestGuestPlayer(
  fixtureRepo: IFixtureRepository,
  playerRepo: IPlayerRepository,
  userRepo: IUserRepository,
  membershipRepo: IMembershipRepository,
  guestRequestRepo: IGuestRequestRepository,
  input: RequestGuestPlayerInput
): Promise<GuestApprovalRequest> {
  // Rule 1: fixture must exist
  const fixture = await fixtureRepo.findById(input.fixtureId);
  if (fixture === null) throw new FixtureNotFoundError(input.fixtureId);

  // Rule 2: fixture must be open for changes (before it is played/canceled)
  if (!OPEN_FOR_GUESTS.has(fixture.status)) {
    throw new FixtureNotOpenForGuestsError(input.fixtureId, fixture.status);
  }

  // Rule 3: guests only allowed in REGULAR stage
  if (fixture.stage !== "REGULAR") {
    throw new GuestNotAllowedInPlayoffError();
  }

  // Rule 4: the requesting team must actually play in this fixture
  if (fixture.homeTeamId !== input.teamId && fixture.awayTeamId !== input.teamId) {
    throw new TeamNotInFixtureError(input.teamId, input.fixtureId);
  }

  // Rule 5: player must exist
  const player = await playerRepo.findById(input.playerId);
  if (player === null) throw new PlayerNotFoundError(input.playerId);

  // Rule 6: requestedByUser must exist
  // TODO: verify user has PRESIDENT role for this team (requires auth)
  const user = await userRepo.findById(input.requestedByUserId);
  if (user === null) throw new UserNotFoundError(input.requestedByUserId);

  // Rule 7: max 1 guest per team per fixture — no pending/approved request may exist
  const existingRequest = await guestRequestRepo.findPendingOrApprovedByTeamAndFixture(
    input.teamId,
    input.fixtureId
  );
  if (existingRequest !== null) {
    throw new GuestRequestAlreadyExistsError(input.teamId, input.fixtureId);
  }

  // Rule 8: player must not already be a regular member of this team
  // (a team's regular players cannot be requested as their own guests)
  const isRegular = await membershipRepo.findActiveRegularByPlayerAndTeam(
    input.playerId,
    input.teamId
  );
  if (isRegular !== null) {
    throw new PlayerAlreadyRegularMemberError(input.playerId, input.teamId);
  }

  return guestRequestRepo.create({
    seasonId: fixture.seasonId,
    fixtureId: input.fixtureId,
    teamId: input.teamId,
    playerId: input.playerId,
    requestedByUserId: input.requestedByUserId,
    justification: input.justification,
  });
}
