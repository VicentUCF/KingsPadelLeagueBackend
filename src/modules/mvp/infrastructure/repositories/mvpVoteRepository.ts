import type {
  PrismaClient,
  MvpVote as PrismaMvpVote,
} from "@prisma/client";
import { VoteType as PrismaVoteType } from "@prisma/client";
import type { CreateMvpVoteData, MvpVote, VoteType } from "../../domain/mvpVote";

// ---------------------------------------------------------------------------
// Repository interface
// ---------------------------------------------------------------------------

export interface IMvpVoteRepository {
  create(data: CreateMvpVoteData): Promise<MvpVote>;
  findByElectionAndVoterAndType(
    electionId: string,
    voterUserId: string,
    voteType: VoteType
  ): Promise<MvpVote | null>;
  findAllByElection(electionId: string): Promise<MvpVote[]>;
}

// ---------------------------------------------------------------------------
// Mapper
// ---------------------------------------------------------------------------

function toDomain(record: PrismaMvpVote): MvpVote {
  return {
    id: record.id,
    seasonId: record.seasonId,
    matchdayId: record.matchdayId,
    mvpElectionId: record.mvpElectionId,
    voterUserId: record.voterUserId,
    votedPlayerId: record.votedPlayerId,
    sourceTeamId: record.sourceTeamId,
    voteType: record.voteType as VoteType,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

// ---------------------------------------------------------------------------
// Prisma implementation
// ---------------------------------------------------------------------------

export class PrismaMvpVoteRepository implements IMvpVoteRepository {
  constructor(private readonly db: PrismaClient) {}

  async create(data: CreateMvpVoteData): Promise<MvpVote> {
    const record = await this.db.mvpVote.create({
      data: {
        seasonId: data.seasonId,
        matchdayId: data.matchdayId,
        mvpElectionId: data.mvpElectionId,
        voterUserId: data.voterUserId,
        votedPlayerId: data.votedPlayerId,
        sourceTeamId: data.sourceTeamId,
        voteType: data.voteType as PrismaVoteType,
      },
    });
    return toDomain(record);
  }

  async findByElectionAndVoterAndType(
    electionId: string,
    voterUserId: string,
    voteType: VoteType
  ): Promise<MvpVote | null> {
    const record = await this.db.mvpVote.findFirst({
      where: { mvpElectionId: electionId, voterUserId, voteType: voteType as PrismaVoteType },
    });
    return record ? toDomain(record) : null;
  }

  async findAllByElection(electionId: string): Promise<MvpVote[]> {
    const records = await this.db.mvpVote.findMany({
      where: { mvpElectionId: electionId },
      orderBy: { createdAt: "asc" },
    });
    return records.map(toDomain);
  }
}
