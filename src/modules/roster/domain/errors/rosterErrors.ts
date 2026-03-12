import { AppError } from "../../../../shared/errors/AppError";
import type { RosterChangeActionType, RequestStatus } from "../rosterChange";

export class SeasonNotActiveError extends AppError {
  constructor(seasonId: string) {
    super(
      `Season '${seasonId}' is not active — roster changes require an active season`,
      "SEASON_NOT_ACTIVE",
      422,
      { seasonId }
    );
    Object.setPrototypeOf(this, SeasonNotActiveError.prototype);
  }
}

export class PlayerAlreadyRegularMemberError extends AppError {
  constructor(playerId: string, teamId: string) {
    super(
      `Player '${playerId}' is already an active regular member of team '${teamId}'`,
      "PLAYER_ALREADY_REGULAR_MEMBER",
      409,
      { playerId, teamId }
    );
    Object.setPrototypeOf(this, PlayerAlreadyRegularMemberError.prototype);
  }
}

export class PlayerRegularInAnotherTeamError extends AppError {
  constructor(playerId: string, seasonId: string) {
    super(
      `Player '${playerId}' already has an active regular membership in another team this season`,
      "PLAYER_REGULAR_IN_ANOTHER_TEAM",
      409,
      { playerId, seasonId }
    );
    Object.setPrototypeOf(this, PlayerRegularInAnotherTeamError.prototype);
  }
}

export class PlayerNotRegularMemberError extends AppError {
  constructor(playerId: string, teamId: string) {
    super(
      `Player '${playerId}' does not have an active regular membership in team '${teamId}'`,
      "PLAYER_NOT_REGULAR_MEMBER",
      422,
      { playerId, teamId }
    );
    Object.setPrototypeOf(this, PlayerNotRegularMemberError.prototype);
  }
}

export class PendingRosterChangeExistsError extends AppError {
  constructor(playerId: string, teamId: string, actionType: RosterChangeActionType) {
    super(
      `A pending '${actionType}' request already exists for player '${playerId}' in team '${teamId}'`,
      "PENDING_ROSTER_CHANGE_EXISTS",
      409,
      { playerId, teamId, actionType }
    );
    Object.setPrototypeOf(this, PendingRosterChangeExistsError.prototype);
  }
}

export class RosterChangeRequestNotFoundError extends AppError {
  constructor(id: string) {
    super(`RosterChangeRequest '${id}' not found`, "ROSTER_CHANGE_REQUEST_NOT_FOUND", 404);
    Object.setPrototypeOf(this, RosterChangeRequestNotFoundError.prototype);
  }
}

export class RosterChangeRequestNotPendingError extends AppError {
  constructor(id: string, status: RequestStatus) {
    super(
      `RosterChangeRequest '${id}' cannot be decided — current status: '${status}'`,
      "ROSTER_CHANGE_REQUEST_NOT_PENDING",
      422,
      { id, status }
    );
    Object.setPrototypeOf(this, RosterChangeRequestNotPendingError.prototype);
  }
}

export class GuestRequestNotFoundError extends AppError {
  constructor(id: string) {
    super(`GuestApprovalRequest '${id}' not found`, "GUEST_REQUEST_NOT_FOUND", 404);
    Object.setPrototypeOf(this, GuestRequestNotFoundError.prototype);
  }
}

export class GuestRequestNotPendingError extends AppError {
  constructor(id: string, status: RequestStatus) {
    super(
      `GuestApprovalRequest '${id}' cannot be decided — current status: '${status}'`,
      "GUEST_REQUEST_NOT_PENDING",
      422,
      { id, status }
    );
    Object.setPrototypeOf(this, GuestRequestNotPendingError.prototype);
  }
}

export class GuestRequestAlreadyExistsError extends AppError {
  constructor(teamId: string, fixtureId: string) {
    super(
      `A pending or approved guest request already exists for team '${teamId}' in fixture '${fixtureId}'`,
      "GUEST_REQUEST_ALREADY_EXISTS",
      409,
      { teamId, fixtureId }
    );
    Object.setPrototypeOf(this, GuestRequestAlreadyExistsError.prototype);
  }
}

export class GuestNotAllowedInPlayoffError extends AppError {
  constructor() {
    super(
      "Guest players are not allowed in playoff stages (PLAY_IN, SEMIFINAL, FINAL)",
      "GUEST_NOT_ALLOWED_IN_PLAYOFF",
      422
    );
    Object.setPrototypeOf(this, GuestNotAllowedInPlayoffError.prototype);
  }
}

export class TeamNotInFixtureError extends AppError {
  constructor(teamId: string, fixtureId: string) {
    super(
      `Team '${teamId}' does not participate in fixture '${fixtureId}'`,
      "TEAM_NOT_IN_FIXTURE",
      422,
      { teamId, fixtureId }
    );
    Object.setPrototypeOf(this, TeamNotInFixtureError.prototype);
  }
}

export class FixtureNotOpenForGuestsError extends AppError {
  constructor(fixtureId: string, status: string) {
    super(
      `Fixture '${fixtureId}' is not open for guest requests (status: '${status}')`,
      "FIXTURE_NOT_OPEN_FOR_GUESTS",
      422,
      { fixtureId, status }
    );
    Object.setPrototypeOf(this, FixtureNotOpenForGuestsError.prototype);
  }
}
