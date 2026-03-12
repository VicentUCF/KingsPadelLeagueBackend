import type {
  PrismaClient,
  TeamMembership as PrismaTeamMembership,
} from "@prisma/client";
import {
  MembershipStatus as PrismaMembershipStatus,
  MembershipType as PrismaMembershipType,
} from "@prisma/client";
import type {
  CreateMembershipData,
  MembershipStatus,
  MembershipType,
  TeamMembership,
} from "../../domain/membership";

// ---------------------------------------------------------------------------
// Interface
// ---------------------------------------------------------------------------

export interface IMembershipRepository {
  create(data: CreateMembershipData): Promise<TeamMembership>;
  findById(id: string): Promise<TeamMembership | null>;
  /** ACTIVE REGULAR membership for a specific player+team */
  findActiveRegularByPlayerAndTeam(
    playerId: string,
    teamId: string
  ): Promise<TeamMembership | null>;
  /** ACTIVE REGULAR membership for a player anywhere in the season */
  findActiveRegularByPlayerInSeason(
    playerId: string,
    seasonId: string
  ): Promise<TeamMembership | null>;
  /** ACTIVE GUEST membership for a player in a given fixture (any team) */
  findActiveGuestByPlayerAndFixture(
    playerId: string,
    fixtureId: string
  ): Promise<TeamMembership | null>;
  /** ACTIVE GUEST membership for a team+fixture slot */
  findActiveGuestByTeamAndFixture(
    teamId: string,
    fixtureId: string
  ): Promise<TeamMembership | null>;
  findAllActiveByTeamAndSeason(
    teamId: string,
    seasonId: string
  ): Promise<TeamMembership[]>;
  updateToRemoved(id: string, effectiveTo: Date, removedAt: Date): Promise<TeamMembership>;
  /**
   * Eligibility check for lineup submission.
   * Returns the membership if the player can play for the team in this fixture:
   *   - ACTIVE REGULAR with effectiveFrom <= scheduledAt and not yet expired, OR
   *   - ACTIVE GUEST membership bound to this exact fixtureId
   */
  findEligibleMembership(
    playerId: string,
    teamId: string,
    fixtureId: string,
    scheduledAt: Date
  ): Promise<TeamMembership | null>;
}

// ---------------------------------------------------------------------------
// Mapper
// ---------------------------------------------------------------------------

function toDomain(record: PrismaTeamMembership): TeamMembership {
  return {
    id: record.id,
    seasonId: record.seasonId,
    teamId: record.teamId,
    playerId: record.playerId,
    fixtureId: record.fixtureId,
    type: record.type as MembershipType,
    status: record.status as MembershipStatus,
    effectiveFrom: record.effectiveFrom,
    effectiveTo: record.effectiveTo,
    approvedByUserId: record.approvedByUserId,
    approvalNotes: record.approvalNotes,
    removedAt: record.removedAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

// ---------------------------------------------------------------------------
// Prisma implementation
// ---------------------------------------------------------------------------

export class PrismaMembershipRepository implements IMembershipRepository {
  constructor(private readonly db: PrismaClient) {}

  async create(data: CreateMembershipData): Promise<TeamMembership> {
    const record = await this.db.teamMembership.create({
      data: {
        seasonId: data.seasonId,
        teamId: data.teamId,
        playerId: data.playerId,
        fixtureId: data.fixtureId ?? null,
        type: data.type as PrismaMembershipType,
        status: data.status as PrismaMembershipStatus,
        effectiveFrom: data.effectiveFrom,
        effectiveTo: data.effectiveTo ?? null,
        approvedByUserId: data.approvedByUserId ?? null,
        approvalNotes: data.approvalNotes ?? null,
      },
    });
    return toDomain(record);
  }

  async findById(id: string): Promise<TeamMembership | null> {
    const record = await this.db.teamMembership.findUnique({ where: { id } });
    return record ? toDomain(record) : null;
  }

  async findActiveRegularByPlayerAndTeam(
    playerId: string,
    teamId: string
  ): Promise<TeamMembership | null> {
    const record = await this.db.teamMembership.findFirst({
      where: {
        playerId,
        teamId,
        type: PrismaMembershipType.REGULAR,
        status: PrismaMembershipStatus.ACTIVE,
      },
    });
    return record ? toDomain(record) : null;
  }

  async findActiveRegularByPlayerInSeason(
    playerId: string,
    seasonId: string
  ): Promise<TeamMembership | null> {
    const record = await this.db.teamMembership.findFirst({
      where: {
        playerId,
        seasonId,
        type: PrismaMembershipType.REGULAR,
        status: PrismaMembershipStatus.ACTIVE,
      },
    });
    return record ? toDomain(record) : null;
  }

  async findActiveGuestByPlayerAndFixture(
    playerId: string,
    fixtureId: string
  ): Promise<TeamMembership | null> {
    const record = await this.db.teamMembership.findFirst({
      where: {
        playerId,
        fixtureId,
        type: PrismaMembershipType.GUEST,
        status: PrismaMembershipStatus.ACTIVE,
      },
    });
    return record ? toDomain(record) : null;
  }

  async findActiveGuestByTeamAndFixture(
    teamId: string,
    fixtureId: string
  ): Promise<TeamMembership | null> {
    const record = await this.db.teamMembership.findFirst({
      where: {
        teamId,
        fixtureId,
        type: PrismaMembershipType.GUEST,
        status: PrismaMembershipStatus.ACTIVE,
      },
    });
    return record ? toDomain(record) : null;
  }

  async findAllActiveByTeamAndSeason(
    teamId: string,
    seasonId: string
  ): Promise<TeamMembership[]> {
    const records = await this.db.teamMembership.findMany({
      where: { teamId, seasonId, status: PrismaMembershipStatus.ACTIVE },
      orderBy: [{ type: "asc" }, { effectiveFrom: "asc" }],
    });
    return records.map(toDomain);
  }

  async findEligibleMembership(
    playerId: string,
    teamId: string,
    fixtureId: string,
    scheduledAt: Date
  ): Promise<TeamMembership | null> {
    const record = await this.db.teamMembership.findFirst({
      where: {
        playerId,
        teamId,
        status: PrismaMembershipStatus.ACTIVE,
        OR: [
          // REGULAR membership with open effectiveTo at scheduledAt
          {
            type: PrismaMembershipType.REGULAR,
            effectiveFrom: { lte: scheduledAt },
            effectiveTo: null,
          },
          // REGULAR membership not yet expired at scheduledAt
          {
            type: PrismaMembershipType.REGULAR,
            effectiveFrom: { lte: scheduledAt },
            effectiveTo: { gt: scheduledAt },
          },
          // GUEST membership bound to this exact fixture
          {
            type: PrismaMembershipType.GUEST,
            fixtureId,
          },
        ],
      },
    });
    return record ? toDomain(record) : null;
  }

  async updateToRemoved(
    id: string,
    effectiveTo: Date,
    removedAt: Date
  ): Promise<TeamMembership> {
    const record = await this.db.teamMembership.update({
      where: { id },
      data: {
        status: PrismaMembershipStatus.REMOVED,
        effectiveTo,
        removedAt,
      },
    });
    return toDomain(record);
  }
}
