export type MvpElectionStatus =
  | "DRAFT"
  | "NOMINATIONS_OPEN"
  | "INTERNAL_VOTING_OPEN"
  | "PUBLIC_VOTING_OPEN"
  | "CLOSED";

export const MVP_ELECTION_STATUS_ORDER: MvpElectionStatus[] = [
  "DRAFT",
  "NOMINATIONS_OPEN",
  "INTERNAL_VOTING_OPEN",
  "PUBLIC_VOTING_OPEN",
  "CLOSED",
];

export type MvpElection = {
  id: string;
  seasonId: string;
  matchdayId: string;
  internalVotingOpensAt: Date;
  internalVotingClosesAt: Date;
  publicVotingOpensAt: Date;
  publicVotingClosesAt: Date;
  status: MvpElectionStatus;
  winnerPlayerId: string | null;
  closedAt: Date | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
};

export type CreateMvpElectionData = {
  seasonId: string;
  matchdayId: string;
  internalVotingOpensAt: Date;
  internalVotingClosesAt: Date;
  publicVotingOpensAt: Date;
  publicVotingClosesAt: Date;
};
