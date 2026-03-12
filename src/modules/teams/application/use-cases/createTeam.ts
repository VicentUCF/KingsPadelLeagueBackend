import { SeasonNotFoundError } from "../../../seasons/domain/errors/seasonErrors";
import type { ISeasonRepository } from "../../../seasons/infrastructure/repositories/seasonRepository";
import type { Team } from "../../domain/team";
import {
  TeamNameAlreadyExistsError,
  TeamSeasonArchivedError,
  TeamSlugAlreadyExistsError,
} from "../../domain/errors/teamErrors";
import type { ITeamRepository } from "../../infrastructure/repositories/teamRepository";

export type CreateTeamInput = {
  seasonId: string;
  name: string;
  slug: string;
  shortName: string;
  description?: string;
  logoUrl?: string;
  primaryColor?: string;
  secondaryColor?: string;
};

export async function createTeam(
  seasonRepo: ISeasonRepository,
  teamRepo: ITeamRepository,
  input: CreateTeamInput
): Promise<Team> {
  // Rule 1: season must exist
  const season = await seasonRepo.findById(input.seasonId);
  if (season === null) {
    throw new SeasonNotFoundError(input.seasonId);
  }

  // Rule 2: cannot create teams in an archived season
  if (season.status === "ARCHIVED") {
    throw new TeamSeasonArchivedError(input.seasonId);
  }

  // Rule 3: team name must be unique within the season
  const existingByName = await teamRepo.findByNameAndSeason(
    input.name,
    input.seasonId
  );
  if (existingByName !== null) {
    throw new TeamNameAlreadyExistsError(input.name, input.seasonId);
  }

  // Rule 4: team slug must be unique within the season
  const existingBySlug = await teamRepo.findBySlugAndSeason(
    input.slug,
    input.seasonId
  );
  if (existingBySlug !== null) {
    throw new TeamSlugAlreadyExistsError(input.slug, input.seasonId);
  }

  return teamRepo.create({
    seasonId: input.seasonId,
    name: input.name,
    slug: input.slug,
    shortName: input.shortName,
    description: input.description,
    logoUrl: input.logoUrl,
    primaryColor: input.primaryColor,
    secondaryColor: input.secondaryColor,
  });
}
