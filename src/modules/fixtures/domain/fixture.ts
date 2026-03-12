import type { MatchdayStage } from "../../matchdays/domain/matchday";

export type FixtureStatus =
  | "SCHEDULED"
  | "READY"
  | "IN_PROGRESS"
  | "PLAYED"
  | "FORFEIT"
  | "CANCELED";

export type Fixture = {
  id: string;
  seasonId: string;
  matchdayId: string;
  stage: MatchdayStage;
  homeTeamId: string;
  awayTeamId: string;
  scheduledAt: Date;
  playedAt: Date | null;
  status: FixtureStatus;
  // Derived fields — only populated after fixture is closed
  homePointsAwarded: number | null;
  awayPointsAwarded: number | null;
  winnerTeamId: string | null;
  loserTeamId: string | null;
  isForfeit: boolean;
  forfeitReason: string | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
  canceledAt: Date | null;
};

export type CreateFixtureData = {
  seasonId: string;
  matchdayId: string;
  stage: MatchdayStage;
  homeTeamId: string;
  awayTeamId: string;
  scheduledAt: Date;
};
