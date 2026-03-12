export type MatchdayStage = "REGULAR" | "PLAY_IN" | "SEMIFINAL" | "FINAL";
export type MatchdayStatus = "DRAFT" | "OPEN" | "IN_PROGRESS" | "CLOSED";

export type Matchday = {
  id: string;
  seasonId: string;
  number: number;
  stage: MatchdayStage;
  name: string;
  description: string | null;
  lineupDeadlineAt: Date;
  lineupsPublishAt: Date;
  scheduledDate: Date;
  status: MatchdayStatus;
  createdAt: Date;
  updatedAt: Date;
  closedAt: Date | null;
};

export type CreateMatchdayData = {
  seasonId: string;
  number: number;
  stage: MatchdayStage;
  name: string;
  description?: string;
  lineupDeadlineAt: Date;
  lineupsPublishAt: Date;
  scheduledDate: Date;
};
