import type { PrismaClient, Matchday as PrismaMatchday } from "@prisma/client";
import {
  MatchdayStage as PrismaMatchdayStage,
  MatchdayStatus as PrismaMatchdayStatus,
} from "@prisma/client";
import type {
  CreateMatchdayData,
  Matchday,
  MatchdayStage,
  MatchdayStatus,
} from "../../domain/matchday";

// ---------------------------------------------------------------------------
// Repository interface
// ---------------------------------------------------------------------------

export interface IMatchdayRepository {
  create(data: CreateMatchdayData): Promise<Matchday>;
  findById(id: string): Promise<Matchday | null>;
  findAllBySeason(seasonId: string): Promise<Matchday[]>;
  findByNumberStageAndSeason(
    number: number,
    stage: MatchdayStage,
    seasonId: string
  ): Promise<Matchday | null>;
}

// ---------------------------------------------------------------------------
// Mapper
// ---------------------------------------------------------------------------

function toDomain(record: PrismaMatchday): Matchday {
  return {
    id: record.id,
    seasonId: record.seasonId,
    number: record.number,
    stage: record.stage as MatchdayStage,
    name: record.name,
    description: record.description,
    lineupDeadlineAt: record.lineupDeadlineAt,
    lineupsPublishAt: record.lineupsPublishAt,
    scheduledDate: record.scheduledDate,
    status: record.status as MatchdayStatus,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    closedAt: record.closedAt,
  };
}

// ---------------------------------------------------------------------------
// Prisma implementation
// ---------------------------------------------------------------------------

export class PrismaMatchdayRepository implements IMatchdayRepository {
  constructor(private readonly db: PrismaClient) {}

  async create(data: CreateMatchdayData): Promise<Matchday> {
    const record = await this.db.matchday.create({
      data: {
        seasonId: data.seasonId,
        number: data.number,
        stage: data.stage as PrismaMatchdayStage,
        name: data.name,
        description: data.description ?? null,
        lineupDeadlineAt: data.lineupDeadlineAt,
        lineupsPublishAt: data.lineupsPublishAt,
        scheduledDate: data.scheduledDate,
        status: PrismaMatchdayStatus.DRAFT,
      },
    });
    return toDomain(record);
  }

  async findById(id: string): Promise<Matchday | null> {
    const record = await this.db.matchday.findUnique({ where: { id } });
    return record ? toDomain(record) : null;
  }

  async findAllBySeason(seasonId: string): Promise<Matchday[]> {
    const records = await this.db.matchday.findMany({
      where: { seasonId },
      orderBy: [{ number: "asc" }, { stage: "asc" }],
    });
    return records.map(toDomain);
  }

  async findByNumberStageAndSeason(
    number: number,
    stage: MatchdayStage,
    seasonId: string
  ): Promise<Matchday | null> {
    // Schema has @@unique([seasonId, number, stage]) — this is guaranteed unique
    const record = await this.db.matchday.findFirst({
      where: { number, stage: stage as PrismaMatchdayStage, seasonId },
    });
    return record ? toDomain(record) : null;
  }
}
