import type {
  PrismaClient,
  Team as PrismaTeam,
  TeamRoleAssignment as PrismaTeamRoleAssignment,
} from "@prisma/client";
import { TeamRole as PrismaTeamRole } from "@prisma/client";
import type {
  CreateTeamData,
  CreateTeamRoleAssignmentData,
  Team,
  TeamRole,
  TeamRoleAssignment,
} from "../../domain/team";

// ---------------------------------------------------------------------------
// Repository interfaces
// ---------------------------------------------------------------------------

export interface ITeamRepository {
  create(data: CreateTeamData): Promise<Team>;
  findById(id: string): Promise<Team | null>;
  findByNameAndSeason(name: string, seasonId: string): Promise<Team | null>;
  findBySlugAndSeason(slug: string, seasonId: string): Promise<Team | null>;
  findAllBySeason(seasonId: string): Promise<Team[]>;
  findAll(): Promise<Team[]>;
}

export interface ITeamRoleRepository {
  create(data: CreateTeamRoleAssignmentData): Promise<TeamRoleAssignment>;
  findActiveRoleInTeam(
    teamId: string,
    role: TeamRole
  ): Promise<TeamRoleAssignment | null>;
  findAllForTeam(teamId: string): Promise<TeamRoleAssignment[]>;
}

// ---------------------------------------------------------------------------
// Mappers
// ---------------------------------------------------------------------------

function teamToDomain(record: PrismaTeam): Team {
  return {
    id: record.id,
    seasonId: record.seasonId,
    name: record.name,
    slug: record.slug,
    shortName: record.shortName,
    description: record.description,
    logoUrl: record.logoUrl,
    primaryColor: record.primaryColor,
    secondaryColor: record.secondaryColor,
    isActive: record.isActive,
    version: record.version,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    archivedAt: record.archivedAt,
  };
}

function roleAssignmentToDomain(
  record: PrismaTeamRoleAssignment
): TeamRoleAssignment {
  return {
    id: record.id,
    seasonId: record.seasonId,
    teamId: record.teamId,
    userId: record.userId,
    role: record.role as TeamRole,
    effectiveFrom: record.effectiveFrom,
    effectiveTo: record.effectiveTo,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

// ---------------------------------------------------------------------------
// Prisma implementations
// ---------------------------------------------------------------------------

export class PrismaTeamRepository implements ITeamRepository {
  constructor(private readonly db: PrismaClient) {}

  async create(data: CreateTeamData): Promise<Team> {
    const record = await this.db.team.create({
      data: {
        seasonId: data.seasonId,
        name: data.name,
        slug: data.slug,
        shortName: data.shortName,
        description: data.description ?? null,
        logoUrl: data.logoUrl ?? null,
        primaryColor: data.primaryColor ?? null,
        secondaryColor: data.secondaryColor ?? null,
      },
    });
    return teamToDomain(record);
  }

  async findById(id: string): Promise<Team | null> {
    const record = await this.db.team.findUnique({ where: { id } });
    return record ? teamToDomain(record) : null;
  }

  async findByNameAndSeason(
    name: string,
    seasonId: string
  ): Promise<Team | null> {
    // The schema has @@unique([seasonId, name]) but we use findFirst for
    // compatibility; the unique constraint enforces correctness at DB level.
    const record = await this.db.team.findFirst({ where: { name, seasonId } });
    return record ? teamToDomain(record) : null;
  }

  async findBySlugAndSeason(
    slug: string,
    seasonId: string
  ): Promise<Team | null> {
    const record = await this.db.team.findFirst({ where: { slug, seasonId } });
    return record ? teamToDomain(record) : null;
  }

  async findAllBySeason(seasonId: string): Promise<Team[]> {
    const records = await this.db.team.findMany({
      where: { seasonId },
      orderBy: { name: "asc" },
    });
    return records.map(teamToDomain);
  }

  async findAll(): Promise<Team[]> {
    const records = await this.db.team.findMany({
      orderBy: [{ seasonId: "desc" }, { name: "asc" }],
    });
    return records.map(teamToDomain);
  }
}

export class PrismaTeamRoleRepository implements ITeamRoleRepository {
  constructor(private readonly db: PrismaClient) {}

  async create(data: CreateTeamRoleAssignmentData): Promise<TeamRoleAssignment> {
    const record = await this.db.teamRoleAssignment.create({
      data: {
        seasonId: data.seasonId,
        teamId: data.teamId,
        userId: data.userId,
        role: data.role as PrismaTeamRole,
        effectiveFrom: data.effectiveFrom,
        effectiveTo: data.effectiveTo ?? null,
      },
    });
    return roleAssignmentToDomain(record);
  }

  async findActiveRoleInTeam(
    teamId: string,
    role: TeamRole
  ): Promise<TeamRoleAssignment | null> {
    // "Active" means: still open-ended (effectiveTo IS NULL) or future-ending
    const record = await this.db.teamRoleAssignment.findFirst({
      where: {
        teamId,
        role: role as PrismaTeamRole,
        OR: [{ effectiveTo: null }, { effectiveTo: { gt: new Date() } }],
      },
    });
    return record ? roleAssignmentToDomain(record) : null;
  }

  async findAllForTeam(teamId: string): Promise<TeamRoleAssignment[]> {
    const records = await this.db.teamRoleAssignment.findMany({
      where: { teamId },
      orderBy: { effectiveFrom: "desc" },
    });
    return records.map(roleAssignmentToDomain);
  }
}
