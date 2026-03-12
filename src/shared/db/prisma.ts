import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { env } from "../config/env";

function createPrismaClient(): PrismaClient {
  const pool = new Pool({ connectionString: env.DATABASE_URL });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const adapter = new PrismaPg(pool as any);

  return new PrismaClient({
    adapter,
    log: ["warn", "error"],
  });
}

// Singleton pattern: reuses the client across hot-reloads in development
// (tsx watch creates new module instances on each reload)
const globalForPrisma = globalThis as unknown as { db: PrismaClient };

export const db: PrismaClient =
  globalForPrisma.db ?? createPrismaClient();

if (env.NODE_ENV !== "production") {
  globalForPrisma.db = db;
}
