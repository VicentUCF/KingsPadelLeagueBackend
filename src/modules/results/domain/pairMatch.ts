import type { PairType } from "../../lineups/domain/lineup";

export type PairMatchStatus = "SCHEDULED" | "PLAYED" | "FORFEIT" | "CANCELED";

export type PairMatch = {
  id: string;
  fixtureId: string;
  pairType: PairType;
  homeLineupPairId: string;
  awayLineupPairId: string;
  pointsValue: number;
  status: PairMatchStatus;
  homeSetsWon: number | null;
  awaySetsWon: number | null;
  homeGamesWon: number | null;
  awayGamesWon: number | null;
  winnerTeamId: string | null;
  loserTeamId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type CreatePairMatchData = {
  fixtureId: string;
  pairType: PairType;
  homeLineupPairId: string;
  awayLineupPairId: string;
  pointsValue: number;
  status: PairMatchStatus;
  homeSetsWon: number;
  awaySetsWon: number;
  homeGamesWon: number;
  awayGamesWon: number;
  winnerTeamId: string;
  loserTeamId: string;
};
