// Must be the first import so process.env is populated before any module reads it
import "dotenv/config";

import { buildApp } from "./app";
import { env } from "./shared/config/env";
import { db } from "./shared/db/prisma";

async function main(): Promise<void> {
  const app = await buildApp();

  // Graceful shutdown: Render sends SIGTERM before stopping the container
  const shutdown = async (signal: string): Promise<void> => {
    app.log.info(`Received ${signal}, shutting down gracefully...`);
    await app.close();
    await db.$disconnect();
    process.exit(0);
  };

  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));

  await app.listen({ host: "0.0.0.0", port: env.PORT });
}

main().catch((err) => {
  console.error("Fatal error during startup:", err);
  process.exit(1);
});
