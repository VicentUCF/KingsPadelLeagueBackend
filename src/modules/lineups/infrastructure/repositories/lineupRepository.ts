import type {
  PrismaClient,
  Lineup as PrismaLineup,
  LineupPair as PrismaLineupPair,
} from "@prisma/client";
import {
  LineupStatus as PrismaLineupStatus,
  PairType as PrismaPairType,
} from "@prisma/client";
import { OptimisticLockConflictError } from "../../../../shared/errors/commonErrors";
import type {
  Lineup,
  LineupPair,
  LineupStatus,
  PairInput,
  PairType,
} from "../../domain/lineup";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type PrismaLineupWithPairs = PrismaLineup & { pairs: PrismaLineupPair[] };

export interface ILineupRepository {
  /** Create a brand-new lineup with its pairs in one transaction */
  submitNew(
    data: {
      fixtureId: string;
      teamId: string;
      submittedByUserId: string;
      pairs: PairInput[];
    },
    submittedAt: Date
  ): Promise<Lineup>;
  /** Replace pairs on an existing SUBMITTED lineup (optimistic lock on version) */
  reSubmit(
    lineupId: string,
    pairs: PairInput[],
    modifiedByUserId: string,
    submittedAt: Date,
    currentVersion: number
  ): Promise<Lineup>;
  /** Transition SUBMITTED → LOCKED */
  lock(lineupId: string, lockedAt: Date, currentVersion: number): Promise<Lineup>;
  /** Transition LOCKED → PUBLISHED */
  publish(lineupId: string, publishedAt: Date, currentVersion: number): Promise<Lineup>;
  /** Admin override: replace pairs on SUBMITTED or LOCKED lineup, result = LOCKED */
  forceChange(
    lineupId: string,
    pairs: PairInput[],
    modifiedByUserId: string,
    overrideReason: string,
    currentVersion: number
  ): Promise<Lineup>;
  findById(id: string): Promise<Lineup | null>;
  findByFixtureAndTeam(fixtureId: string, teamId: string): Promise<Lineup | null>;
  findAllByFixture(fixtureId: string): Promise<Lineup[]>;
}

// ---------------------------------------------------------------------------
// Mappers
// ---------------------------------------------------------------------------

function pairToDomain(record: PrismaLineupPair): LineupPair {
  return {
    id: record.id,
    lineupId: record.lineupId,
    pairType: record.pairType as PairType,
    playerOneId: record.playerOneId,
    playerTwoId: record.playerTwoId,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

function toDomain(record: PrismaLineupWithPairs): Lineup {
  return {
    id: record.id,
    fixtureId: record.fixtureId,
    teamId: record.teamId,
    submittedByUserId: record.submittedByUserId,
    lastModifiedByUserId: record.lastModifiedByUserId,
    submittedAt: record.submittedAt,
    lockedAt: record.lockedAt,
    publishedAt: record.publishedAt,
    status: record.status as LineupStatus,
    isAdminOverride: record.isAdminOverride,
    overrideReason: record.overrideReason,
    version: record.version,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    pairs: record.pairs.map(pairToDomain),
  };
}

function pairsCreateData(lineupId: string, pairs: PairInput[]) {
  return pairs.map((p) => ({
    lineupId,
    pairType: p.pairType as PrismaPairType,
    playerOneId: p.playerOneId,
    playerTwoId: p.playerTwoId,
  }));
}

// ---------------------------------------------------------------------------
// Prisma implementation
// ---------------------------------------------------------------------------

export class PrismaLineupRepository implements ILineupRepository {
  constructor(private readonly db: PrismaClient) {}

  async submitNew(
    data: {
      fixtureId: string;
      teamId: string;
      submittedByUserId: string;
      pairs: PairInput[];
    },
    submittedAt: Date
  ): Promise<Lineup> {
    const record = await this.db.lineup.create({
      data: {
        fixtureId: data.fixtureId,
        teamId: data.teamId,
        submittedByUserId: data.submittedByUserId,
        submittedAt,
        status: PrismaLineupStatus.SUBMITTED,
        pairs: { create: data.pairs.map((p) => ({
          pairType: p.pairType as PrismaPairType,
          playerOneId: p.playerOneId,
          playerTwoId: p.playerTwoId,
        })) },
      },
      include: { pairs: true },
    });
    return toDomain(record);
  }

  async reSubmit(
    lineupId: string,
    pairs: PairInput[],
    modifiedByUserId: string,
    submittedAt: Date,
    currentVersion: number
  ): Promise<Lineup> {
    return this.db.$transaction(async (tx) => {
      const { count } = await tx.lineup.updateMany({
        where: { id: lineupId, version: currentVersion },
        data: {
          lastModifiedByUserId: modifiedByUserId,
          submittedAt,
          status: PrismaLineupStatus.SUBMITTED,
          version: { increment: 1 },
        },
      });
      if (count === 0) throw new OptimisticLockConflictError(lineupId);

      await tx.lineupPair.deleteMany({ where: { lineupId } });
      await tx.lineupPair.createMany({ data: pairsCreateData(lineupId, pairs) });

      const updated = await tx.lineup.findUniqueOrThrow({
        where: { id: lineupId },
        include: { pairs: true },
      });
      return toDomain(updated);
    });
  }

  async lock(lineupId: string, lockedAt: Date, currentVersion: number): Promise<Lineup> {
    return this.db.$transaction(async (tx) => {
      const { count } = await tx.lineup.updateMany({
        where: { id: lineupId, version: currentVersion },
        data: {
          status: PrismaLineupStatus.LOCKED,
          lockedAt,
          version: { increment: 1 },
        },
      });
      if (count === 0) throw new OptimisticLockConflictError(lineupId);

      const updated = await tx.lineup.findUniqueOrThrow({
        where: { id: lineupId },
        include: { pairs: true },
      });
      return toDomain(updated);
    });
  }

  async publish(lineupId: string, publishedAt: Date, currentVersion: number): Promise<Lineup> {
    return this.db.$transaction(async (tx) => {
      const { count } = await tx.lineup.updateMany({
        where: { id: lineupId, version: currentVersion },
        data: {
          status: PrismaLineupStatus.PUBLISHED,
          publishedAt,
          version: { increment: 1 },
        },
      });
      if (count === 0) throw new OptimisticLockConflictError(lineupId);

      const updated = await tx.lineup.findUniqueOrThrow({
        where: { id: lineupId },
        include: { pairs: true },
      });
      return toDomain(updated);
    });
  }

  async forceChange(
    lineupId: string,
    pairs: PairInput[],
    modifiedByUserId: string,
    overrideReason: string,
    currentVersion: number
  ): Promise<Lineup> {
    return this.db.$transaction(async (tx) => {
      const { count } = await tx.lineup.updateMany({
        where: { id: lineupId, version: currentVersion },
        data: {
          lastModifiedByUserId: modifiedByUserId,
          isAdminOverride: true,
          overrideReason,
          status: PrismaLineupStatus.LOCKED,
          version: { increment: 1 },
        },
      });
      if (count === 0) throw new OptimisticLockConflictError(lineupId);

      await tx.lineupPair.deleteMany({ where: { lineupId } });
      await tx.lineupPair.createMany({ data: pairsCreateData(lineupId, pairs) });

      const updated = await tx.lineup.findUniqueOrThrow({
        where: { id: lineupId },
        include: { pairs: true },
      });
      return toDomain(updated);
    });
  }

  async findById(id: string): Promise<Lineup | null> {
    const record = await this.db.lineup.findUnique({
      where: { id },
      include: { pairs: true },
    });
    return record ? toDomain(record) : null;
  }

  async findByFixtureAndTeam(fixtureId: string, teamId: string): Promise<Lineup | null> {
    const record = await this.db.lineup.findUnique({
      where: { fixtureId_teamId: { fixtureId, teamId } },
      include: { pairs: true },
    });
    return record ? toDomain(record) : null;
  }

  async findAllByFixture(fixtureId: string): Promise<Lineup[]> {
    const records = await this.db.lineup.findMany({
      where: { fixtureId },
      include: { pairs: true },
      orderBy: { teamId: "asc" },
    });
    return records.map(toDomain);
  }
}
