import { AppError } from "../../../../shared/errors/AppError";
import type { TeamRole } from "../team";

export class TeamNotFoundError extends AppError {
  constructor(id: string) {
    super(`Team '${id}' not found`, "TEAM_NOT_FOUND", 404);
  }
}

export class TeamNameAlreadyExistsError extends AppError {
  constructor(name: string, seasonId: string) {
    super(
      `Team with name '${name}' already exists in this season`,
      "TEAM_NAME_ALREADY_EXISTS",
      409,
      { name, seasonId }
    );
  }
}

export class TeamSlugAlreadyExistsError extends AppError {
  constructor(slug: string, seasonId: string) {
    super(
      `Team with slug '${slug}' already exists in this season`,
      "TEAM_SLUG_ALREADY_EXISTS",
      409,
      { slug, seasonId }
    );
  }
}

export class TeamRoleAlreadyAssignedError extends AppError {
  constructor(teamId: string, role: TeamRole) {
    super(
      `Role '${role}' is already actively assigned in team '${teamId}'`,
      "TEAM_ROLE_ALREADY_ASSIGNED",
      409,
      { teamId, role }
    );
  }
}

export class TeamSeasonArchivedError extends AppError {
  constructor(seasonId: string) {
    super(
      `Cannot create a team in an archived season '${seasonId}'`,
      "TEAM_SEASON_ARCHIVED",
      422,
      { seasonId }
    );
  }
}
