import type { RequestStatus } from "./rosterChange";

export type GuestApprovalRequest = {
  id: string;
  seasonId: string;
  fixtureId: string;
  teamId: string;
  playerId: string;
  requestedByUserId: string;
  justification: string;
  status: RequestStatus;
  decidedByUserId: string | null;
  decidedAt: Date | null;
  decisionNotes: string | null;
  canceledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type CreateGuestApprovalRequestData = {
  seasonId: string;
  fixtureId: string;
  teamId: string;
  playerId: string;
  requestedByUserId: string;
  justification: string;
};
