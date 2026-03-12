export type MvpNomination = {
  id: string;
  seasonId: string;
  matchdayId: string;
  mvpElectionId: string;
  teamId: string;
  playerId: string;
  nominatedByUserId: string;
  createdAt: Date;
  updatedAt: Date;
};

export type CreateMvpNominationData = {
  seasonId: string;
  matchdayId: string;
  mvpElectionId: string;
  teamId: string;
  playerId: string;
  nominatedByUserId: string;
};
