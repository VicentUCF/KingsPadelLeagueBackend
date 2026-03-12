import type {
  PrismaClient,
  MvpElection as PrismaMvpElection,
} from "@prisma/client";
import {
  MvpElectionStatus as PrismaMvpElectionStatus,
} from "@prisma/client";
import { OptimisticLockConflictError } from "../../../../shared/errors/commonErrors";
import type {
  CreateMvpElectionData,
  MvpElection,
  MvpElectionStatus,
} from "../../domain/mvpElection";

// ---------------------------------------------------------------------------
// Repository interface
// ---------------------------------------------------------------------------

export interface IMvpElectionRepository {
  create(data: CreateMvpElectionData): Promise<MvpElection>;
  findById(id: string): Promise<MvpElection | null>;
  findByMatchday(matchdayId: string): Promise<MvpElection | null>;
  advance(id: string, newStatus: MvpElectionStatus, currentVersion: number): Promise<MvpElection>;
  close(id: string, winnerPlayerId: string, currentVersion: number): Promise<MvpElection>;
}

// ---------------------------------------------------------------------------
// Mapper
// ---------------------------------------------------------------------------

function toDomain(record: PrismaMvpElection): MvpElection {
  return {
    id: record.id,
    seasonId: record.seasonId,
    matchdayId: record.matchdayId,
    internalVotingOpensAt: record.internalVotingOpensAt,
    internalVotingClosesAt: record.internalVotingClosesAt,
    publicVotingOpensAt: record.publicVotingOpensAt,
    publicVotingClosesAt: record.publicVotingClosesAt,
    status: record.status as MvpElectionStatus,
    winnerPlayerId: record.winnerPlayerId,
    closedAt: record.closedAt,
    version: record.version,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

// ---------------------------------------------------------------------------
// Prisma implementation
// ---------------------------------------------------------------------------

export class PrismaMvpElectionRepository implements IMvpElectionRepository {
  constructor(private readonly db: PrismaClient) {}

  async create(data: CreateMvpElectionData): Promise<MvpElection> {
    const record = await this.db.mvpElection.create({
      data: {
        seasonId: data.seasonId,
        matchdayId: data.matchdayId,
        internalVotingOpensAt: data.internalVotingOpensAt,
        internalVotingClosesAt: data.internalVotingClosesAt,
        publicVotingOpensAt: data.publicVotingOpensAt,
        publicVotingClosesAt: data.publicVotingClosesAt,
        status: PrismaMvpElectionStatus.DRAFT,
      },
    });
    return toDomain(record);
  }

  async findById(id: string): Promise<MvpElection | null> {
    const record = await this.db.mvpElection.findUnique({ where: { id } });
    return record ? toDomain(record) : null;
  }

  async findByMatchday(matchdayId: string): Promise<MvpElection | null> {
    const record = await this.db.mvpElection.findUnique({ where: { matchdayId } });
    return record ? toDomain(record) : null;
  }

  async advance(id: string, newStatus: MvpElectionStatus, currentVersion: number): Promise<MvpElection> {
    const result = await this.db.mvpElection.updateMany({
      where: { id, version: currentVersion },
      data: {
        status: newStatus as PrismaMvpElectionStatus,
        version: { increment: 1 },
      },
    });
    if (result.count === 0) throw new OptimisticLockConflictError(id);
    const updated = await this.db.mvpElection.findUniqueOrThrow({ where: { id } });
    return toDomain(updated);
  }

  async close(id: string, winnerPlayerId: string, currentVersion: number): Promise<MvpElection> {
    const result = await this.db.mvpElection.updateMany({
      where: { id, version: currentVersion },
      data: {
        status: PrismaMvpElectionStatus.CLOSED,
        winnerPlayerId,
        closedAt: new Date(),
        version: { increment: 1 },
      },
    });
    if (result.count === 0) throw new OptimisticLockConflictError(id);
    const updated = await this.db.mvpElection.findUniqueOrThrow({ where: { id } });
    return toDomain(updated);
  }
}
