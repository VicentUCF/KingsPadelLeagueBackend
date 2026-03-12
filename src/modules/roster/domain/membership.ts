export type MembershipType = "REGULAR" | "GUEST";
export type MembershipStatus = "ACTIVE" | "ENDED" | "REMOVED";

export type TeamMembership = {
  id: string;
  seasonId: string;
  teamId: string;
  playerId: string;
  fixtureId: string | null; // null for REGULAR, required for GUEST
  type: MembershipType;
  status: MembershipStatus;
  effectiveFrom: Date;
  effectiveTo: Date | null;
  approvedByUserId: string | null;
  approvalNotes: string | null;
  removedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type CreateMembershipData = {
  seasonId: string;
  teamId: string;
  playerId: string;
  fixtureId?: string;
  type: MembershipType;
  status: MembershipStatus;
  effectiveFrom: Date;
  effectiveTo?: Date;
  approvedByUserId?: string;
  approvalNotes?: string;
};
