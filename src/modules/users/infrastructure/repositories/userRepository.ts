import type {
  PrismaClient,
  User as PrismaUser,
  UserGlobalRole as PrismaUserGlobalRole,
} from "@prisma/client";
import { GlobalUserRole as PrismaGlobalUserRole } from "@prisma/client";
import type { CreateUserData, GlobalRole, UpsertUserData, User } from "../../domain/user";

// ---------------------------------------------------------------------------
// Repository interface
// ---------------------------------------------------------------------------

export interface IUserRepository {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  findByUsername(username: string): Promise<User | null>;
  create(data: CreateUserData): Promise<User>;
  upsertByEmail(data: UpsertUserData): Promise<User>;
  setActive(userId: string, isActive: boolean): Promise<User>;
  assignGlobalRole(userId: string, role: GlobalRole): Promise<void>;
  removeGlobalRole(userId: string, role: GlobalRole): Promise<void>;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

type UserWithRoles = PrismaUser & { globalRoles: PrismaUserGlobalRole[] };

function toDomain(record: UserWithRoles): User {
  return {
    id: record.id,
    email: record.email,
    username: record.username,
    displayName: record.displayName,
    isActive: record.isActive,
    globalRoles: record.globalRoles.map((r) => r.role as GlobalRole),
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  };
}

const INCLUDE_ROLES = { globalRoles: true } as const;

function deriveUsername(email: string): string {
  // "john.doe@example.com" → "john.doe" (trimmed to 30 chars, lowercase)
  return email.split("@")[0]!.toLowerCase().slice(0, 30);
}

// ---------------------------------------------------------------------------
// Prisma implementation
// ---------------------------------------------------------------------------

export class PrismaUserRepository implements IUserRepository {
  constructor(private readonly db: PrismaClient) {}

  async findById(id: string): Promise<User | null> {
    const record = await this.db.user.findUnique({
      where: { id },
      include: INCLUDE_ROLES,
    });
    return record ? toDomain(record) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const record = await this.db.user.findUnique({
      where: { email },
      include: INCLUDE_ROLES,
    });
    return record ? toDomain(record) : null;
  }

  async findByUsername(username: string): Promise<User | null> {
    const record = await this.db.user.findUnique({
      where: { username },
      include: INCLUDE_ROLES,
    });
    return record ? toDomain(record) : null;
  }

  async create(data: CreateUserData): Promise<User> {
    const record = await this.db.user.create({
      data: {
        email: data.email,
        username: data.username,
        displayName: data.displayName,
        // passwordHash is unused with Supabase Auth — stored as empty string
        passwordHash: "",
      },
      include: INCLUDE_ROLES,
    });
    return toDomain(record);
  }

  /**
   * Creates or updates the user identified by email.
   * Called on every authenticated request to keep displayName in sync.
   * On creation, username is auto-derived from the email local part.
   * If the auto-derived username collides, a numeric suffix is appended.
   */
  async upsertByEmail(data: UpsertUserData): Promise<User> {
    const existing = await this.db.user.findUnique({
      where: { email: data.email },
      include: INCLUDE_ROLES,
    });

    if (existing) {
      const updated = await this.db.user.update({
        where: { email: data.email },
        data: { displayName: data.displayName },
        include: INCLUDE_ROLES,
      });
      return toDomain(updated);
    }

    // First time this Supabase user hits our backend — provision a local User
    const baseUsername = deriveUsername(data.email);
    let username = baseUsername;
    let attempt = 0;

    while (true) {
      const collision = await this.db.user.findUnique({ where: { username } });
      if (!collision) break;
      attempt++;
      username = `${baseUsername}${attempt}`;
    }

    const created = await this.db.user.create({
      data: {
        email: data.email,
        username,
        displayName: data.displayName,
        passwordHash: "",
      },
      include: INCLUDE_ROLES,
    });
    return toDomain(created);
  }

  async setActive(userId: string, isActive: boolean): Promise<User> {
    const record = await this.db.user.update({
      where: { id: userId },
      data: { isActive },
      include: INCLUDE_ROLES,
    });
    return toDomain(record);
  }

  async assignGlobalRole(userId: string, role: GlobalRole): Promise<void> {
    await this.db.userGlobalRole.create({
      data: { userId, role: role as PrismaGlobalUserRole },
    });
  }

  async removeGlobalRole(userId: string, role: GlobalRole): Promise<void> {
    await this.db.userGlobalRole.deleteMany({
      where: { userId, role: role as PrismaGlobalUserRole },
    });
  }
}
