import type { IMatchdayRepository } from "../../../matchdays/infrastructure/repositories/matchdayRepository";
import { MatchdayNotFoundError } from "../../../matchdays/domain/errors/matchdayErrors";
import { UserNotFoundError } from "../../../users/domain/errors/userErrors";
import type { IUserRepository } from "../../../users/infrastructure/repositories/userRepository";
import type { MvpElection } from "../../domain/mvpElection";
import {
  MvpElectionAlreadyExistsError,
  MvpElectionInvalidDatesError,
} from "../../domain/errors/mvpErrors";
import type { IMvpElectionRepository } from "../../infrastructure/repositories/mvpElectionRepository";

export type CreateMvpElectionInput = {
  seasonId: string;
  matchdayId: string;
  internalVotingOpensAt: Date;
  internalVotingClosesAt: Date;
  publicVotingOpensAt: Date;
  publicVotingClosesAt: Date;
  createdByUserId: string;
};

export async function createMvpElection(
  electionRepo: IMvpElectionRepository,
  matchdayRepo: IMatchdayRepository,
  userRepo: IUserRepository,
  input: CreateMvpElectionInput
): Promise<MvpElection> {
  // Rule 1: acting user must exist
  const user = await userRepo.findById(input.createdByUserId);
  if (user === null) throw new UserNotFoundError(input.createdByUserId);

  // Rule 2: matchday must exist and belong to season
  const matchday = await matchdayRepo.findById(input.matchdayId);
  if (matchday === null) throw new MatchdayNotFoundError(input.matchdayId);
  if (matchday.seasonId !== input.seasonId) throw new MatchdayNotFoundError(input.matchdayId);

  // Rule 3: no election already exists for this matchday
  const existing = await electionRepo.findByMatchday(input.matchdayId);
  if (existing !== null) throw new MvpElectionAlreadyExistsError(input.matchdayId);

  // Rule 4: date validation
  if (input.internalVotingOpensAt >= input.internalVotingClosesAt) {
    throw new MvpElectionInvalidDatesError(
      "internalVotingOpensAt must be before internalVotingClosesAt"
    );
  }
  if (input.internalVotingClosesAt >= input.publicVotingOpensAt) {
    throw new MvpElectionInvalidDatesError(
      "internalVotingClosesAt must be before publicVotingOpensAt"
    );
  }
  if (input.publicVotingOpensAt >= input.publicVotingClosesAt) {
    throw new MvpElectionInvalidDatesError(
      "publicVotingOpensAt must be before publicVotingClosesAt"
    );
  }

  return electionRepo.create({
    seasonId: input.seasonId,
    matchdayId: input.matchdayId,
    internalVotingOpensAt: input.internalVotingOpensAt,
    internalVotingClosesAt: input.internalVotingClosesAt,
    publicVotingOpensAt: input.publicVotingOpensAt,
    publicVotingClosesAt: input.publicVotingClosesAt,
  });
}
