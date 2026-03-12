import { AppError } from "../../../../shared/errors/AppError";
import type { MvpElectionStatus } from "../mvpElection";

export class MvpElectionNotFoundError extends AppError {
  constructor(id: string) {
    super(`MVP election '${id}' not found`, "MVP_ELECTION_NOT_FOUND", 404);
  }
}

export class MvpElectionAlreadyExistsError extends AppError {
  constructor(matchdayId: string) {
    super(
      `An MVP election already exists for matchday '${matchdayId}'`,
      "MVP_ELECTION_ALREADY_EXISTS",
      409,
      { matchdayId }
    );
  }
}

export class MvpElectionWrongStatusError extends AppError {
  constructor(electionId: string, required: MvpElectionStatus | MvpElectionStatus[], actual: MvpElectionStatus) {
    const requiredStr = Array.isArray(required) ? required.join(" or ") : required;
    super(
      `MVP election '${electionId}' must be ${requiredStr} — current status: '${actual}'`,
      "MVP_ELECTION_WRONG_STATUS",
      422,
      { electionId, required, actual }
    );
  }
}

export class MvpElectionInvalidDatesError extends AppError {
  constructor(reason: string) {
    super(reason, "MVP_ELECTION_INVALID_DATES", 422);
  }
}

export class MvpNominationAlreadyExistsError extends AppError {
  constructor(teamId: string, electionId: string) {
    super(
      `Team '${teamId}' has already nominated a player for election '${electionId}'`,
      "MVP_NOMINATION_ALREADY_EXISTS",
      409,
      { teamId, electionId }
    );
  }
}

export class MvpVoteAlreadyExistsError extends AppError {
  constructor(voterUserId: string, electionId: string, voteType: string) {
    super(
      `User '${voterUserId}' has already cast a ${voteType} vote for election '${electionId}'`,
      "MVP_VOTE_ALREADY_EXISTS",
      409,
      { voterUserId, electionId, voteType }
    );
  }
}

export class MvpPlayerNotNominatedError extends AppError {
  constructor(playerId: string, electionId: string) {
    super(
      `Player '${playerId}' is not nominated in election '${electionId}'`,
      "MVP_PLAYER_NOT_NOMINATED",
      422,
      { playerId, electionId }
    );
  }
}

export class MvpElectionNoNominationsError extends AppError {
  constructor(electionId: string) {
    super(
      `Election '${electionId}' has no nominations and cannot be closed`,
      "MVP_ELECTION_NO_NOMINATIONS",
      422,
      { electionId }
    );
  }
}
