import Fastify, { type FastifyInstance } from "fastify";
import sensible from "@fastify/sensible";
import helmet from "@fastify/helmet";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import { env } from "./shared/config/env";
import { errorHandler } from "./shared/http/errorHandler";
import { registerSwagger } from "./shared/plugins/swagger";
import { registerAuth } from "./shared/plugins/auth";
import { usersRoutes } from "./modules/users/infrastructure/http/users.routes";
import { seasonsRoutes } from "./modules/seasons/infrastructure/http/seasons.routes";
import { teamsRoutes } from "./modules/teams/infrastructure/http/teams.routes";
import { playersRoutes } from "./modules/players/infrastructure/http/players.routes";
import { matchdaysRoutes } from "./modules/matchdays/infrastructure/http/matchdays.routes";
import { fixturesRoutes } from "./modules/fixtures/infrastructure/http/fixtures.routes";
import { rosterRoutes } from "./modules/roster/infrastructure/http/roster.routes";
import { lineupsRoutes } from "./modules/lineups/infrastructure/http/lineups.routes";
import { resultsRoutes } from "./modules/results/infrastructure/http/results.routes";
import { mvpRoutes } from "./modules/mvp/infrastructure/http/mvp.routes";

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: {
      level: env.LOG_LEVEL,
    },
  });

  // Security headers
  await app.register(helmet, { contentSecurityPolicy: false });

  // CORS — parse comma-separated origins from env
  const origins = env.CORS_ORIGIN === "*"
    ? "*"
    : env.CORS_ORIGIN.split(",").map((o) => o.trim());
  await app.register(cors, { origin: origins });

  // Rate limiting — 200 req/min per IP by default
  await app.register(rateLimit, {
    max: 200,
    timeWindow: "1 minute",
    errorResponseBuilder: () => ({
      error: { code: "RATE_LIMITED", message: "Too many requests, slow down" },
    }),
  });

  // Provides httpErrors helpers and sensible defaults
  await app.register(sensible);

  // Global error handler — must be registered before routes
  app.setErrorHandler(errorHandler);

  // OpenAPI docs — available at /docs
  await registerSwagger(app);

  // Auth plugin: registers @fastify/jwt + `fastify.authenticate` decorator
  await registerAuth(app);

  // Health check — no auth, no business logic
  app.get("/health", {
    schema: {
      tags: ["health"],
      summary: "Health check",
      response: {
        200: {
          type: "object",
          properties: {
            status: { type: "string" },
            timestamp: { type: "string" },
          },
        },
      },
    },
  }, async () => ({
    status: "ok",
    timestamp: new Date().toISOString(),
  }));

  // Modules
  await app.register(usersRoutes);
  await app.register(seasonsRoutes);
  await app.register(teamsRoutes);
  await app.register(playersRoutes);
  await app.register(matchdaysRoutes);
  await app.register(fixturesRoutes);
  await app.register(rosterRoutes);
  await app.register(lineupsRoutes);
  await app.register(resultsRoutes);
  await app.register(mvpRoutes);

  return app;
}
