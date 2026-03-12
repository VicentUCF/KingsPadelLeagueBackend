import type { PrismaClient, Player as PrismaPlayer } from "@prisma/client";
import type { CreatePlayerData, DominantSide, Player } from "../../domain/player";

// ---------------------------------------------------------------------------
// Repository interface
// ---------------------------------------------------------------------------

export interface IPlayerRepository {
  create(data: CreatePlayerData): Promise<Player>;
  findById(id: string): Promise<Player | null>;
  findByUserId(userId: string): Promise<Player | null>;
  findAll(): Promise<Player[]>;
}

// ---------------------------------------------------------------------------
// Mapper
// ---------------------------------------------------------------------------

function toDomain(record: PrismaPlayer): Player {
  return {
    id: record.id,
    userId: record.userId,
    firstName: record.firstName,
    lastName: record.lastName,
    nickName: record.nickName,
    fullName: record.fullName,
    profileImageUrl: record.profileImageUrl,
    birthDate: record.birthDate,
    // DB stores a plain string; cast is safe since we enforce the enum at HTTP input
    dominantSide: record.dominantSide as DominantSide | null,
    bio: record.bio,
    isActive: record.isActive,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

// ---------------------------------------------------------------------------
// Prisma implementation
// ---------------------------------------------------------------------------

export class PrismaPlayerRepository implements IPlayerRepository {
  constructor(private readonly db: PrismaClient) {}

  async create(data: CreatePlayerData): Promise<Player> {
    const record = await this.db.player.create({
      data: {
        userId: data.userId ?? null,
        firstName: data.firstName,
        lastName: data.lastName,
        nickName: data.nickName ?? null,
        fullName: data.fullName ?? null,
        profileImageUrl: data.profileImageUrl ?? null,
        birthDate: data.birthDate ?? null,
        dominantSide: data.dominantSide ?? null,
        bio: data.bio ?? null,
      },
    });
    return toDomain(record);
  }

  async findById(id: string): Promise<Player | null> {
    const record = await this.db.player.findUnique({ where: { id } });
    return record ? toDomain(record) : null;
  }

  async findByUserId(userId: string): Promise<Player | null> {
    // userId has @unique in the schema — findUnique is safe and optimal
    const record = await this.db.player.findUnique({ where: { userId } });
    return record ? toDomain(record) : null;
  }

  async findAll(): Promise<Player[]> {
    const records = await this.db.player.findMany({
      where: { isActive: true },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    });
    return records.map(toDomain);
  }
}
