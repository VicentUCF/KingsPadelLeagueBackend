import { PlayerNotFoundError } from "../../../players/domain/errors/playerErrors";
import type { IPlayerRepository } from "../../../players/infrastructure/repositories/playerRepository";
import { UserNotFoundError } from "../../../users/domain/errors/userErrors";
import type { IUserRepository } from "../../../users/infrastructure/repositories/userRepository";
import type { MvpNomination } from "../../domain/mvpNomination";
import {
  MvpElectionNotFoundError,
  MvpElectionWrongStatusError,
  MvpNominationAlreadyExistsError,
} from "../../domain/errors/mvpErrors";
import type { IMvpElectionRepository } from "../../infrastructure/repositories/mvpElectionRepository";
import type { IMvpNominationRepository } from "../../infrastructure/repositories/mvpNominationRepository";

export type NominateMvpInput = {
  electionId: string;
  teamId: string;
  playerId: string;
  nominatedByUserId: string;
};

export async function nominateMvp(
  electionRepo: IMvpElectionRepository,
  nominationRepo: IMvpNominationRepository,
  playerRepo: IPlayerRepository,
  userRepo: IUserRepository,
  input: NominateMvpInput
): Promise<MvpNomination> {
  // Rule 1: election must exist and be NOMINATIONS_OPEN
  const election = await electionRepo.findById(input.electionId);
  if (election === null) throw new MvpElectionNotFoundError(input.electionId);
  if (election.status !== "NOMINATIONS_OPEN") {
    throw new MvpElectionWrongStatusError(input.electionId, "NOMINATIONS_OPEN", election.status);
  }

  // Rule 2: acting user must exist
  const user = await userRepo.findById(input.nominatedByUserId);
  if (user === null) throw new UserNotFoundError(input.nominatedByUserId);

  // Rule 3: nominated player must exist
  const player = await playerRepo.findById(input.playerId);
  if (player === null) throw new PlayerNotFoundError(input.playerId);

  // Rule 4: team must not have already nominated someone for this election
  const existing = await nominationRepo.findByElectionAndTeam(input.electionId, input.teamId);
  if (existing !== null) throw new MvpNominationAlreadyExistsError(input.teamId, input.electionId);

  return nominationRepo.create({
    seasonId: election.seasonId,
    matchdayId: election.matchdayId,
    mvpElectionId: election.id,
    teamId: input.teamId,
    playerId: input.playerId,
    nominatedByUserId: input.nominatedByUserId,
  });
}
