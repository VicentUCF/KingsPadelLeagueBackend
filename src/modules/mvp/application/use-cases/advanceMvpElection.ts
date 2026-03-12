import { UserNotFoundError } from "../../../users/domain/errors/userErrors";
import type { IUserRepository } from "../../../users/infrastructure/repositories/userRepository";
import type { MvpElection, MvpElectionStatus } from "../../domain/mvpElection";
import { MVP_ELECTION_STATUS_ORDER } from "../../domain/mvpElection";
import {
  MvpElectionNotFoundError,
  MvpElectionWrongStatusError,
} from "../../domain/errors/mvpErrors";
import type { IMvpElectionRepository } from "../../infrastructure/repositories/mvpElectionRepository";

const ADVANCEABLE_STATUSES: MvpElectionStatus[] = [
  "DRAFT",
  "NOMINATIONS_OPEN",
  "INTERNAL_VOTING_OPEN",
];

export type AdvanceMvpElectionInput = {
  electionId: string;
  advancedByUserId: string;
};

export async function advanceMvpElection(
  electionRepo: IMvpElectionRepository,
  userRepo: IUserRepository,
  input: AdvanceMvpElectionInput
): Promise<MvpElection> {
  // Rule 1: election must exist
  const election = await electionRepo.findById(input.electionId);
  if (election === null) throw new MvpElectionNotFoundError(input.electionId);

  // Rule 2: election must be in an advanceable status (not CLOSED or PUBLIC_VOTING_OPEN)
  if (!(ADVANCEABLE_STATUSES as string[]).includes(election.status)) {
    throw new MvpElectionWrongStatusError(input.electionId, ADVANCEABLE_STATUSES, election.status);
  }

  // Rule 3: acting user must exist
  const user = await userRepo.findById(input.advancedByUserId);
  if (user === null) throw new UserNotFoundError(input.advancedByUserId);

  const currentIdx = MVP_ELECTION_STATUS_ORDER.indexOf(election.status);
  const nextStatus = MVP_ELECTION_STATUS_ORDER[currentIdx + 1]!;

  return electionRepo.advance(election.id, nextStatus, election.version);
}
