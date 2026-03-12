import type { PrismaClient, Sanction as PrismaSanction } from "@prisma/client";
import { SanctionType as PrismaSanctionType } from "@prisma/client";
import type { CreateSanctionData, Sanction, SanctionType } from "../../domain/sanction";

// ---------------------------------------------------------------------------
// Repository interface
// ---------------------------------------------------------------------------

export interface ISanctionRepository {
  create(data: CreateSanctionData): Promise<Sanction>;
  findBySeasonAndDedupeKey(seasonId: string, dedupeKey: string): Promise<Sanction | null>;
  findAllActiveBySeason(seasonId: string): Promise<Sanction[]>;
}

// ---------------------------------------------------------------------------
// Mapper
// ---------------------------------------------------------------------------

function toDomain(record: PrismaSanction): Sanction {
  return {
    id: record.id,
    seasonId: record.seasonId,
    teamId: record.teamId,
    fixtureId: record.fixtureId,
    matchdayId: record.matchdayId,
    type: record.type as SanctionType,
    pointsDelta: record.pointsDelta,
    reason: record.reason,
    dedupeKey: record.dedupeKey,
    appliedByUserId: record.appliedByUserId,
    appliedAt: record.appliedAt,
    reversedAt: record.reversedAt,
    reversedByUserId: record.reversedByUserId,
    reversalReason: record.reversalReason,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

// ---------------------------------------------------------------------------
// Prisma implementation
// ---------------------------------------------------------------------------

export class PrismaSanctionRepository implements ISanctionRepository {
  constructor(private readonly db: PrismaClient) {}

  async create(data: CreateSanctionData): Promise<Sanction> {
    const record = await this.db.sanction.create({
      data: {
        seasonId: data.seasonId,
        teamId: data.teamId,
        fixtureId: data.fixtureId,
        matchdayId: data.matchdayId,
        type: data.type as PrismaSanctionType,
        pointsDelta: data.pointsDelta,
        reason: data.reason,
        dedupeKey: data.dedupeKey,
        appliedByUserId: data.appliedByUserId,
        appliedAt: data.appliedAt,
      },
    });
    return toDomain(record);
  }

  async findBySeasonAndDedupeKey(seasonId: string, dedupeKey: string): Promise<Sanction | null> {
    const record = await this.db.sanction.findUnique({
      where: { seasonId_dedupeKey: { seasonId, dedupeKey } },
    });
    return record ? toDomain(record) : null;
  }

  async findAllActiveBySeason(seasonId: string): Promise<Sanction[]> {
    const records = await this.db.sanction.findMany({
      where: { seasonId, reversedAt: null },
    });
    return records.map(toDomain);
  }
}
