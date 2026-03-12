import { UserNotFoundError } from "../../../users/domain/errors/userErrors";
import type { IUserRepository } from "../../../users/infrastructure/repositories/userRepository";
import type { MvpElection } from "../../domain/mvpElection";
import {
  MvpElectionNoNominationsError,
  MvpElectionNotFoundError,
  MvpElectionWrongStatusError,
} from "../../domain/errors/mvpErrors";
import type { IMvpElectionRepository } from "../../infrastructure/repositories/mvpElectionRepository";
import type { IMvpNominationRepository } from "../../infrastructure/repositories/mvpNominationRepository";
import type { IMvpVoteRepository } from "../../infrastructure/repositories/mvpVoteRepository";

export type CloseMvpElectionInput = {
  electionId: string;
  closedByUserId: string;
};

export async function closeMvpElection(
  electionRepo: IMvpElectionRepository,
  nominationRepo: IMvpNominationRepository,
  voteRepo: IMvpVoteRepository,
  userRepo: IUserRepository,
  input: CloseMvpElectionInput
): Promise<MvpElection> {
  // Rule 1: election must exist and be PUBLIC_VOTING_OPEN
  const election = await electionRepo.findById(input.electionId);
  if (election === null) throw new MvpElectionNotFoundError(input.electionId);
  if (election.status !== "PUBLIC_VOTING_OPEN") {
    throw new MvpElectionWrongStatusError(
      input.electionId, "PUBLIC_VOTING_OPEN", election.status
    );
  }

  // Rule 2: acting user must exist
  const user = await userRepo.findById(input.closedByUserId);
  if (user === null) throw new UserNotFoundError(input.closedByUserId);

  // Rule 3: at least one nomination must exist
  const nominations = await nominationRepo.findAllByElection(input.electionId);
  if (nominations.length === 0) throw new MvpElectionNoNominationsError(input.electionId);

  // Rule 4: count all votes (INTERNAL + PUBLIC combined) per nominated player
  const votes = await voteRepo.findAllByElection(input.electionId);

  // Initialize vote counts for all nominated players
  const voteCounts = new Map<string, number>();
  for (const nomination of nominations) {
    voteCounts.set(nomination.playerId, 0);
  }
  for (const vote of votes) {
    const current = voteCounts.get(vote.votedPlayerId) ?? 0;
    voteCounts.set(vote.votedPlayerId, current + 1);
  }

  // Rule 5: winner = player with most votes; tiebreaker = first nominated (alphabetical by playerId)
  let winnerPlayerId = nominations[0]!.playerId;
  let maxVotes = voteCounts.get(winnerPlayerId) ?? 0;

  for (const [playerId, count] of voteCounts) {
    if (count > maxVotes || (count === maxVotes && playerId < winnerPlayerId)) {
      winnerPlayerId = playerId;
      maxVotes = count;
    }
  }

  return electionRepo.close(election.id, winnerPlayerId, election.version);
}
