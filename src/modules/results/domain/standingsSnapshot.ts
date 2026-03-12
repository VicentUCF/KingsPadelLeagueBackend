export type SeasonStandingsSnapshot = {
  id: string;
  seasonId: string;
  teamId: string;
  matchesPlayed: number;
  points: number;
  gameDifference: number;
  gamesFor: number;
  gamesAgainst: number;
  sanctionsDelta: number;
  rank: number;
  version: number;
  recalculatedAt: Date;
  createdAt: Date;
  updatedAt: Date;
};

export type UpsertSnapshotData = {
  seasonId: string;
  teamId: string;
  matchesPlayed: number;
  points: number;
  gameDifference: number;
  gamesFor: number;
  gamesAgainst: number;
  sanctionsDelta: number;
  rank: number;
  recalculatedAt: Date;
};
