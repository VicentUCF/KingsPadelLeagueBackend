import type {
  PrismaClient,
  MvpNomination as PrismaMvpNomination,
} from "@prisma/client";
import type { CreateMvpNominationData, MvpNomination } from "../../domain/mvpNomination";

// ---------------------------------------------------------------------------
// Repository interface
// ---------------------------------------------------------------------------

export interface IMvpNominationRepository {
  create(data: CreateMvpNominationData): Promise<MvpNomination>;
  findByElectionAndTeam(electionId: string, teamId: string): Promise<MvpNomination | null>;
  findAllByElection(electionId: string): Promise<MvpNomination[]>;
}

// ---------------------------------------------------------------------------
// Mapper
// ---------------------------------------------------------------------------

function toDomain(record: PrismaMvpNomination): MvpNomination {
  return {
    id: record.id,
    seasonId: record.seasonId,
    matchdayId: record.matchdayId,
    mvpElectionId: record.mvpElectionId,
    teamId: record.teamId,
    playerId: record.playerId,
    nominatedByUserId: record.nominatedByUserId,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

// ---------------------------------------------------------------------------
// Prisma implementation
// ---------------------------------------------------------------------------

export class PrismaMvpNominationRepository implements IMvpNominationRepository {
  constructor(private readonly db: PrismaClient) {}

  async create(data: CreateMvpNominationData): Promise<MvpNomination> {
    const record = await this.db.mvpNomination.create({
      data: {
        seasonId: data.seasonId,
        matchdayId: data.matchdayId,
        mvpElectionId: data.mvpElectionId,
        teamId: data.teamId,
        playerId: data.playerId,
        nominatedByUserId: data.nominatedByUserId,
      },
    });
    return toDomain(record);
  }

  async findByElectionAndTeam(electionId: string, teamId: string): Promise<MvpNomination | null> {
    // The DB unique constraint is (matchdayId, teamId). We query by election + team.
    const record = await this.db.mvpNomination.findFirst({
      where: { mvpElectionId: electionId, teamId },
    });
    return record ? toDomain(record) : null;
  }

  async findAllByElection(electionId: string): Promise<MvpNomination[]> {
    const records = await this.db.mvpNomination.findMany({
      where: { mvpElectionId: electionId },
      orderBy: { createdAt: "asc" },
    });
    return records.map(toDomain);
  }
}
