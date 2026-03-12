export type SanctionType = "LATE_LINEUP" | "ADMIN_DECISION";

export type Sanction = {
  id: string;
  seasonId: string;
  teamId: string;
  fixtureId: string | null;
  matchdayId: string | null;
  type: SanctionType;
  pointsDelta: number;
  reason: string;
  dedupeKey: string;
  appliedByUserId: string;
  appliedAt: Date;
  reversedAt: Date | null;
  reversedByUserId: string | null;
  reversalReason: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type CreateSanctionData = {
  seasonId: string;
  teamId: string;
  fixtureId?: string;
  matchdayId?: string;
  type: SanctionType;
  pointsDelta: number;
  reason: string;
  dedupeKey: string;
  appliedByUserId: string;
  appliedAt: Date;
};
