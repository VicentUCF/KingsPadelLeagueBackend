import type { PrismaClient, Fixture as PrismaFixture } from "@prisma/client";
import {
  FixtureStatus as PrismaFixtureStatus,
  MatchdayStage as PrismaMatchdayStage,
} from "@prisma/client";
import type {
  CreateFixtureData,
  Fixture,
  FixtureStatus,
} from "../../domain/fixture";
import type { MatchdayStage } from "../../../matchdays/domain/matchday";

// ---------------------------------------------------------------------------
// Repository interface
// ---------------------------------------------------------------------------

export interface IFixtureRepository {
  create(data: CreateFixtureData): Promise<Fixture>;
  findById(id: string): Promise<Fixture | null>;
  findAllByMatchday(matchdayId: string): Promise<Fixture[]>;
  findByTeamsInMatchday(
    matchdayId: string,
    teamAId: string,
    teamBId: string
  ): Promise<Fixture | null>;
  findAllPlayedBySeason(seasonId: string): Promise<Fixture[]>;
  markAsPlayed(
    id: string,
    data: {
      homePointsAwarded: number;
      awayPointsAwarded: number;
      winnerTeamId: string;
      loserTeamId: string;
      playedAt: Date;
    },
    currentVersion: number
  ): Promise<Fixture>;
}

// ---------------------------------------------------------------------------
// Mapper
// ---------------------------------------------------------------------------

function toDomain(record: PrismaFixture): Fixture {
  return {
    id: record.id,
    seasonId: record.seasonId,
    matchdayId: record.matchdayId,
    stage: record.stage as MatchdayStage,
    homeTeamId: record.homeTeamId,
    awayTeamId: record.awayTeamId,
    scheduledAt: record.scheduledAt,
    playedAt: record.playedAt,
    status: record.status as FixtureStatus,
    homePointsAwarded: record.homePointsAwarded,
    awayPointsAwarded: record.awayPointsAwarded,
    winnerTeamId: record.winnerTeamId,
    loserTeamId: record.loserTeamId,
    isForfeit: record.isForfeit,
    forfeitReason: record.forfeitReason,
    version: record.version,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    canceledAt: record.canceledAt,
  };
}

// ---------------------------------------------------------------------------
// Prisma implementation
// ---------------------------------------------------------------------------

export class PrismaFixtureRepository implements IFixtureRepository {
  constructor(private readonly db: PrismaClient) {}

  async create(data: CreateFixtureData): Promise<Fixture> {
    const record = await this.db.fixture.create({
      data: {
        seasonId: data.seasonId,
        matchdayId: data.matchdayId,
        stage: data.stage as PrismaMatchdayStage,
        homeTeamId: data.homeTeamId,
        awayTeamId: data.awayTeamId,
        scheduledAt: data.scheduledAt,
        status: PrismaFixtureStatus.SCHEDULED,
      },
    });
    return toDomain(record);
  }

  async findById(id: string): Promise<Fixture | null> {
    const record = await this.db.fixture.findUnique({ where: { id } });
    return record ? toDomain(record) : null;
  }

  async findAllByMatchday(matchdayId: string): Promise<Fixture[]> {
    const records = await this.db.fixture.findMany({
      where: { matchdayId },
      orderBy: { scheduledAt: "asc" },
    });
    return records.map(toDomain);
  }

  async findAllPlayedBySeason(seasonId: string): Promise<Fixture[]> {
    const records = await this.db.fixture.findMany({
      where: { seasonId, status: PrismaFixtureStatus.PLAYED },
      orderBy: { playedAt: "asc" },
    });
    return records.map(toDomain);
  }

  async markAsPlayed(
    id: string,
    data: {
      homePointsAwarded: number;
      awayPointsAwarded: number;
      winnerTeamId: string;
      loserTeamId: string;
      playedAt: Date;
    },
    currentVersion: number
  ): Promise<Fixture> {
    const { OptimisticLockConflictError } = await import(
      "../../../../shared/errors/commonErrors"
    );
    const result = await this.db.fixture.updateMany({
      where: { id, version: currentVersion },
      data: {
        status: PrismaFixtureStatus.PLAYED,
        homePointsAwarded: data.homePointsAwarded,
        awayPointsAwarded: data.awayPointsAwarded,
        winnerTeamId: data.winnerTeamId,
        loserTeamId: data.loserTeamId,
        playedAt: data.playedAt,
        version: { increment: 1 },
      },
    });
    if (result.count === 0) throw new OptimisticLockConflictError(id);
    const updated = await this.db.fixture.findUniqueOrThrow({ where: { id } });
    return toDomain(updated);
  }

  async findByTeamsInMatchday(
    matchdayId: string,
    teamAId: string,
    teamBId: string
  ): Promise<Fixture | null> {
    // Check both directions: A vs B and B vs A
    const record = await this.db.fixture.findFirst({
      where: {
        matchdayId,
        OR: [
          { homeTeamId: teamAId, awayTeamId: teamBId },
          { homeTeamId: teamBId, awayTeamId: teamAId },
        ],
      },
    });
    return record ? toDomain(record) : null;
  }
}
