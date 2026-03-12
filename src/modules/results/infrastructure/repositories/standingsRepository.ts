import type {
  PrismaClient,
  SeasonStandingsSnapshot as PrismaSnapshot,
} from "@prisma/client";
import type {
  SeasonStandingsSnapshot,
  UpsertSnapshotData,
} from "../../domain/standingsSnapshot";

// ---------------------------------------------------------------------------
// Repository interface
// ---------------------------------------------------------------------------

export interface IStandingsRepository {
  upsertAll(snapshots: UpsertSnapshotData[]): Promise<SeasonStandingsSnapshot[]>;
  findAllBySeason(seasonId: string): Promise<SeasonStandingsSnapshot[]>;
}

// ---------------------------------------------------------------------------
// Mapper
// ---------------------------------------------------------------------------

function toDomain(record: PrismaSnapshot): SeasonStandingsSnapshot {
  return {
    id: record.id,
    seasonId: record.seasonId,
    teamId: record.teamId,
    matchesPlayed: record.matchesPlayed,
    points: record.points,
    gameDifference: record.gameDifference,
    gamesFor: record.gamesFor,
    gamesAgainst: record.gamesAgainst,
    sanctionsDelta: record.sanctionsDelta,
    rank: record.rank,
    version: record.version,
    recalculatedAt: record.recalculatedAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

// ---------------------------------------------------------------------------
// Prisma implementation
// ---------------------------------------------------------------------------

export class PrismaStandingsRepository implements IStandingsRepository {
  constructor(private readonly db: PrismaClient) {}

  async upsertAll(snapshots: UpsertSnapshotData[]): Promise<SeasonStandingsSnapshot[]> {
    const results = await this.db.$transaction(
      snapshots.map((s) =>
        this.db.seasonStandingsSnapshot.upsert({
          where: { seasonId_teamId: { seasonId: s.seasonId, teamId: s.teamId } },
          create: {
            seasonId: s.seasonId,
            teamId: s.teamId,
            matchesPlayed: s.matchesPlayed,
            points: s.points,
            gameDifference: s.gameDifference,
            gamesFor: s.gamesFor,
            gamesAgainst: s.gamesAgainst,
            sanctionsDelta: s.sanctionsDelta,
            rank: s.rank,
            recalculatedAt: s.recalculatedAt,
          },
          update: {
            matchesPlayed: s.matchesPlayed,
            points: s.points,
            gameDifference: s.gameDifference,
            gamesFor: s.gamesFor,
            gamesAgainst: s.gamesAgainst,
            sanctionsDelta: s.sanctionsDelta,
            rank: s.rank,
            recalculatedAt: s.recalculatedAt,
            version: { increment: 1 },
          },
        })
      )
    );
    return results.map(toDomain);
  }

  async findAllBySeason(seasonId: string): Promise<SeasonStandingsSnapshot[]> {
    const records = await this.db.seasonStandingsSnapshot.findMany({
      where: { seasonId },
      orderBy: { rank: "asc" },
    });
    return records.map(toDomain);
  }
}
