import { AppError } from "../../../../shared/errors/AppError";
import type { Season } from "../../domain/season";
import {
  SeasonSlugAlreadyExistsError,
} from "../../domain/errors/seasonErrors";
import type { ISeasonRepository } from "../../infrastructure/repositories/seasonRepository";

export type CreateSeasonInput = {
  name: string;
  slug: string;
  year: number;
  startsAt: Date;
  endsAt?: Date;
};

export async function createSeason(
  repo: ISeasonRepository,
  input: CreateSeasonInput
): Promise<Season> {
  // Rule 1: slug must be unique
  const existing = await repo.findBySlug(input.slug);
  if (existing !== null) {
    throw new SeasonSlugAlreadyExistsError(input.slug);
  }

  // Rule 2: startsAt must be before endsAt
  if (input.endsAt !== undefined && input.startsAt >= input.endsAt) {
    throw new AppError(
      "startsAt must be before endsAt",
      "SEASON_INVALID_DATES",
      422
    );
  }

  // Rule 3: year must match startsAt's calendar year
  if (input.startsAt.getFullYear() !== input.year) {
    throw new AppError(
      `startsAt year (${input.startsAt.getFullYear()}) must match year field (${input.year})`,
      "SEASON_INVALID_YEAR",
      422
    );
  }

  return repo.create({
    name: input.name,
    slug: input.slug,
    year: input.year,
    startsAt: input.startsAt,
    endsAt: input.endsAt,
  });
}
