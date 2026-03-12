export type SeasonStatus = "DRAFT" | "ACTIVE" | "FINISHED" | "ARCHIVED";

export type Season = {
  id: string;
  name: string;
  slug: string;
  year: number;
  status: SeasonStatus;
  startsAt: Date;
  endsAt: Date | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
  archivedAt: Date | null;
};

export type CreateSeasonData = {
  name: string;
  slug: string;
  year: number;
  startsAt: Date;
  endsAt?: Date;
};
