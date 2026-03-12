import { UserNotFoundError } from "../../../users/domain/errors/userErrors";
import type { IUserRepository } from "../../../users/infrastructure/repositories/userRepository";
import type { Sanction, SanctionType } from "../../domain/sanction";
import { SanctionDuplicateError } from "../../domain/errors/resultErrors";
import type { ISanctionRepository } from "../../infrastructure/repositories/sanctionRepository";

export type ApplySanctionInput = {
  seasonId: string;
  teamId: string;
  fixtureId?: string;
  matchdayId?: string;
  type: SanctionType;
  pointsDelta: number;
  reason: string;
  dedupeKey: string;
  appliedByUserId: string;
};

export async function applySanction(
  sanctionRepo: ISanctionRepository,
  userRepo: IUserRepository,
  input: ApplySanctionInput
): Promise<Sanction> {
  // Rule 1: acting user must exist
  const user = await userRepo.findById(input.appliedByUserId);
  if (user === null) throw new UserNotFoundError(input.appliedByUserId);

  // Rule 2: dedupeKey must be unique within season
  const existing = await sanctionRepo.findBySeasonAndDedupeKey(input.seasonId, input.dedupeKey);
  if (existing !== null) throw new SanctionDuplicateError(input.dedupeKey);

  return sanctionRepo.create({
    seasonId: input.seasonId,
    teamId: input.teamId,
    fixtureId: input.fixtureId,
    matchdayId: input.matchdayId,
    type: input.type,
    pointsDelta: input.pointsDelta,
    reason: input.reason,
    dedupeKey: input.dedupeKey,
    appliedByUserId: input.appliedByUserId,
    appliedAt: new Date(),
  });
}
