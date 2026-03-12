export type TeamRole = "PRESIDENT" | "DELEGATE";

export type Team = {
  id: string;
  seasonId: string;
  name: string;
  slug: string;
  shortName: string;
  description: string | null;
  logoUrl: string | null;
  primaryColor: string | null;
  secondaryColor: string | null;
  isActive: boolean;
  version: number;
  createdAt: Date;
  updatedAt: Date;
  archivedAt: Date | null;
};

export type CreateTeamData = {
  seasonId: string;
  name: string;
  slug: string;
  shortName: string;
  description?: string;
  logoUrl?: string;
  primaryColor?: string;
  secondaryColor?: string;
};

export type TeamRoleAssignment = {
  id: string;
  seasonId: string;
  teamId: string;
  userId: string;
  role: TeamRole;
  effectiveFrom: Date;
  effectiveTo: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type CreateTeamRoleAssignmentData = {
  seasonId: string;
  teamId: string;
  userId: string;
  role: TeamRole;
  effectiveFrom: Date;
  effectiveTo?: Date;
};
