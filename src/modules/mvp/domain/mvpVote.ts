export type VoteType = "INTERNAL" | "PUBLIC";

export type MvpVote = {
  id: string;
  seasonId: string;
  matchdayId: string;
  mvpElectionId: string;
  voterUserId: string;
  votedPlayerId: string;
  sourceTeamId: string | null;
  voteType: VoteType;
  createdAt: Date;
  updatedAt: Date;
};

export type CreateMvpVoteData = {
  seasonId: string;
  matchdayId: string;
  mvpElectionId: string;
  voterUserId: string;
  votedPlayerId: string;
  sourceTeamId?: string;
  voteType: VoteType;
};
