import type { PrismaClient, Season as PrismaSeason } from "@prisma/client";
import { SeasonStatus as PrismaSeasonStatus } from "@prisma/client";
import type { CreateSeasonData, Season, SeasonStatus } from "../../domain/season";
import { SeasonConcurrentModificationError } from "../../domain/errors/seasonErrors";

// ---------------------------------------------------------------------------
// Repository interface
// ---------------------------------------------------------------------------

export interface ISeasonRepository {
  create(data: CreateSeasonData): Promise<Season>;
  findById(id: string): Promise<Season | null>;
  findBySlug(slug: string): Promise<Season | null>;
  findActive(): Promise<Season | null>;
  findAll(): Promise<Season[]>;
  activateWithOptimisticLock(
    id: string,
    currentVersion: number
  ): Promise<Season>;
}

// ---------------------------------------------------------------------------
// Mapper
// ---------------------------------------------------------------------------

function toDomain(record: PrismaSeason): Season {
  return {
    id: record.id,
    name: record.name,
    slug: record.slug,
    year: record.year,
    // Prisma's const-enum type is structurally identical to the domain union;
    // the cast is safe and keeps Prisma types out of the domain layer.
    status: record.status as SeasonStatus,
    startsAt: record.startsAt,
    endsAt: record.endsAt,
    version: record.version,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    archivedAt: record.archivedAt,
  };
}

// ---------------------------------------------------------------------------
// Prisma implementation
// ---------------------------------------------------------------------------

export class PrismaSeasonRepository implements ISeasonRepository {
  constructor(private readonly db: PrismaClient) {}

  async create(data: CreateSeasonData): Promise<Season> {
    const record = await this.db.season.create({
      data: {
        name: data.name,
        slug: data.slug,
        year: data.year,
        status: PrismaSeasonStatus.DRAFT,
        startsAt: data.startsAt,
        endsAt: data.endsAt ?? null,
      },
    });
    return toDomain(record);
  }

  async findById(id: string): Promise<Season | null> {
    const record = await this.db.season.findUnique({ where: { id } });
    return record ? toDomain(record) : null;
  }

  async findBySlug(slug: string): Promise<Season | null> {
    const record = await this.db.season.findUnique({ where: { slug } });
    return record ? toDomain(record) : null;
  }

  async findActive(): Promise<Season | null> {
    const record = await this.db.season.findFirst({
      where: { status: PrismaSeasonStatus.ACTIVE },
    });
    return record ? toDomain(record) : null;
  }

  async findAll(): Promise<Season[]> {
    const records = await this.db.season.findMany({
      orderBy: { year: "desc" },
    });
    return records.map(toDomain);
  }

  async activateWithOptimisticLock(
    id: string,
    currentVersion: number
  ): Promise<Season> {
    // Use updateMany with version check to detect concurrent modifications.
    // updateMany returns { count } but not the updated record — a second
    // findUniqueOrThrow is needed. Two round-trips is acceptable for Phase 1.
    const result = await this.db.season.updateMany({
      where: { id, version: currentVersion },
      data: {
        status: PrismaSeasonStatus.ACTIVE,
        version: { increment: 1 },
      },
    });

    if (result.count === 0) {
      throw new SeasonConcurrentModificationError(id);
    }

    const updated = await this.db.season.findUniqueOrThrow({ where: { id } });
    return toDomain(updated);
  }
}
