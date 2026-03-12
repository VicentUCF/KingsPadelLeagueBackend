export type RosterChangeActionType = "ADD_REGULAR" | "REMOVE_REGULAR";
export type RequestStatus = "PENDING" | "APPROVED" | "REJECTED" | "CANCELED";

export type RosterChangeRequest = {
  id: string;
  seasonId: string;
  teamId: string;
  playerId: string;
  actionType: RosterChangeActionType;
  requestedByUserId: string;
  justification: string;
  effectiveFrom: Date;
  status: RequestStatus;
  decidedByUserId: string | null;
  decidedAt: Date | null;
  decisionNotes: string | null;
  canceledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type CreateRosterChangeData = {
  seasonId: string;
  teamId: string;
  playerId: string;
  actionType: RosterChangeActionType;
  requestedByUserId: string;
  justification: string;
  effectiveFrom: Date;
};

// Used in transactional repository methods
export type DecisionMeta = {
  decidedByUserId: string;
  decidedAt: Date;
  decisionNotes?: string;
};
