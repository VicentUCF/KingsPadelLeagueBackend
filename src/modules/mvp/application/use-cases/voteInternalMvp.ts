import { UserNotFoundError } from "../../../users/domain/errors/userErrors";
import type { IUserRepository } from "../../../users/infrastructure/repositories/userRepository";
import type { MvpVote } from "../../domain/mvpVote";
import {
  MvpElectionNotFoundError,
  MvpElectionWrongStatusError,
  MvpPlayerNotNominatedError,
  MvpVoteAlreadyExistsError,
} from "../../domain/errors/mvpErrors";
import type { IMvpElectionRepository } from "../../infrastructure/repositories/mvpElectionRepository";
import type { IMvpNominationRepository } from "../../infrastructure/repositories/mvpNominationRepository";
import type { IMvpVoteRepository } from "../../infrastructure/repositories/mvpVoteRepository";

export type VoteInternalMvpInput = {
  electionId: string;
  voterUserId: string;
  votedPlayerId: string;
  sourceTeamId?: string;
};

export async function voteInternalMvp(
  electionRepo: IMvpElectionRepository,
  nominationRepo: IMvpNominationRepository,
  voteRepo: IMvpVoteRepository,
  userRepo: IUserRepository,
  input: VoteInternalMvpInput
): Promise<MvpVote> {
  // Rule 1: election must exist and be INTERNAL_VOTING_OPEN
  const election = await electionRepo.findById(input.electionId);
  if (election === null) throw new MvpElectionNotFoundError(input.electionId);
  if (election.status !== "INTERNAL_VOTING_OPEN") {
    throw new MvpElectionWrongStatusError(
      input.electionId, "INTERNAL_VOTING_OPEN", election.status
    );
  }

  // Rule 2: acting user must exist
  const user = await userRepo.findById(input.voterUserId);
  if (user === null) throw new UserNotFoundError(input.voterUserId);

  // Rule 3: voted player must be nominated
  const nominations = await nominationRepo.findAllByElection(input.electionId);
  const isNominated = nominations.some((n) => n.playerId === input.votedPlayerId);
  if (!isNominated) throw new MvpPlayerNotNominatedError(input.votedPlayerId, input.electionId);

  // Rule 4: user must not have already cast an internal vote for this election
  const existing = await voteRepo.findByElectionAndVoterAndType(
    input.electionId, input.voterUserId, "INTERNAL"
  );
  if (existing !== null) {
    throw new MvpVoteAlreadyExistsError(input.voterUserId, input.electionId, "INTERNAL");
  }

  return voteRepo.create({
    seasonId: election.seasonId,
    matchdayId: election.matchdayId,
    mvpElectionId: election.id,
    voterUserId: input.voterUserId,
    votedPlayerId: input.votedPlayerId,
    sourceTeamId: input.sourceTeamId,
    voteType: "INTERNAL",
  });
}
