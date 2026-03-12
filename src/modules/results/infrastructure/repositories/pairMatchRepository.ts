import type { PrismaClient, PairMatch as PrismaPairMatch } from "@prisma/client";
import {
  PairMatchStatus as PrismaPairMatchStatus,
  PairType as PrismaPairType,
} from "@prisma/client";
import type { CreatePairMatchData, PairMatch, PairMatchStatus } from "../../domain/pairMatch";
import type { PairType } from "../../../lineups/domain/lineup";

// ---------------------------------------------------------------------------
// Repository interface
// ---------------------------------------------------------------------------

export interface IPairMatchRepository {
  upsert(data: CreatePairMatchData): Promise<PairMatch>;
  findByFixtureAndPairType(fixtureId: string, pairType: PairType): Promise<PairMatch | null>;
  findAllByFixture(fixtureId: string): Promise<PairMatch[]>;
  findAllByFixtureIds(fixtureIds: string[]): Promise<PairMatch[]>;
}

// ---------------------------------------------------------------------------
// Mapper
// ---------------------------------------------------------------------------

function toDomain(record: PrismaPairMatch): PairMatch {
  return {
    id: record.id,
    fixtureId: record.fixtureId,
    pairType: record.pairType as PairType,
    homeLineupPairId: record.homeLineupPairId,
    awayLineupPairId: record.awayLineupPairId,
    pointsValue: record.pointsValue,
    status: record.status as PairMatchStatus,
    homeSetsWon: record.homeSetsWon,
    awaySetsWon: record.awaySetsWon,
    homeGamesWon: record.homeGamesWon,
    awayGamesWon: record.awayGamesWon,
    winnerTeamId: record.winnerTeamId,
    loserTeamId: record.loserTeamId,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

// ---------------------------------------------------------------------------
// Prisma implementation
// ---------------------------------------------------------------------------

export class PrismaPairMatchRepository implements IPairMatchRepository {
  constructor(private readonly db: PrismaClient) {}

  async upsert(data: CreatePairMatchData): Promise<PairMatch> {
    const record = await this.db.pairMatch.upsert({
      where: { fixtureId_pairType: { fixtureId: data.fixtureId, pairType: data.pairType as PrismaPairType } },
      create: {
        fixtureId: data.fixtureId,
        pairType: data.pairType as PrismaPairType,
        homeLineupPairId: data.homeLineupPairId,
        awayLineupPairId: data.awayLineupPairId,
        pointsValue: data.pointsValue,
        status: PrismaPairMatchStatus.PLAYED,
        homeSetsWon: data.homeSetsWon,
        awaySetsWon: data.awaySetsWon,
        homeGamesWon: data.homeGamesWon,
        awayGamesWon: data.awayGamesWon,
        winnerTeamId: data.winnerTeamId,
        loserTeamId: data.loserTeamId,
      },
      update: {
        homeLineupPairId: data.homeLineupPairId,
        awayLineupPairId: data.awayLineupPairId,
        pointsValue: data.pointsValue,
        status: PrismaPairMatchStatus.PLAYED,
        homeSetsWon: data.homeSetsWon,
        awaySetsWon: data.awaySetsWon,
        homeGamesWon: data.homeGamesWon,
        awayGamesWon: data.awayGamesWon,
        winnerTeamId: data.winnerTeamId,
        loserTeamId: data.loserTeamId,
      },
    });
    return toDomain(record);
  }

  async findByFixtureAndPairType(fixtureId: string, pairType: PairType): Promise<PairMatch | null> {
    const record = await this.db.pairMatch.findUnique({
      where: { fixtureId_pairType: { fixtureId, pairType: pairType as PrismaPairType } },
    });
    return record ? toDomain(record) : null;
  }

  async findAllByFixture(fixtureId: string): Promise<PairMatch[]> {
    const records = await this.db.pairMatch.findMany({ where: { fixtureId } });
    return records.map(toDomain);
  }

  async findAllByFixtureIds(fixtureIds: string[]): Promise<PairMatch[]> {
    const records = await this.db.pairMatch.findMany({
      where: { fixtureId: { in: fixtureIds } },
    });
    return records.map(toDomain);
  }
}
