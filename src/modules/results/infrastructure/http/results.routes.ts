import type { FastifyInstance } from "fastify";
import { db } from "../../../../shared/db/prisma";
import { PrismaFixtureRepository } from "../../../fixtures/infrastructure/repositories/fixtureRepository";
import { PrismaLineupRepository } from "../../../lineups/infrastructure/repositories/lineupRepository";
import { PrismaUserRepository } from "../../../users/infrastructure/repositories/userRepository";
import { PrismaPairMatchRepository } from "../repositories/pairMatchRepository";
import { PrismaSanctionRepository } from "../repositories/sanctionRepository";
import { PrismaStandingsRepository } from "../repositories/standingsRepository";
import { registerPairMatchResult } from "../../application/use-cases/registerPairMatchResult";
import { closeFixture } from "../../application/use-cases/closeFixture";
import { applySanction } from "../../application/use-cases/applySanction";
import { recalculateStandingsSnapshot } from "../../application/use-cases/recalculateStandingsSnapshot";
import {
  RegisterPairMatchResultSchema,
  CloseFixtureSchema,
  ApplySanctionSchema,
} from "./results.schema";
import { requireAdmin } from "../../../../shared/plugins/guards";
import type { PairMatch } from "../../domain/pairMatch";
import type { Sanction } from "../../domain/sanction";
import type { SeasonStandingsSnapshot } from "../../domain/standingsSnapshot";
import type { Fixture } from "../../../fixtures/domain/fixture";

// ---------------------------------------------------------------------------
// Response DTOs
// ---------------------------------------------------------------------------

function pairMatchToDto(pm: PairMatch) {
  return {
    id: pm.id,
    fixtureId: pm.fixtureId,
    pairType: pm.pairType,
    homeLineupPairId: pm.homeLineupPairId,
    awayLineupPairId: pm.awayLineupPairId,
    pointsValue: pm.pointsValue,
    status: pm.status,
    homeSetsWon: pm.homeSetsWon,
    awaySetsWon: pm.awaySetsWon,
    homeGamesWon: pm.homeGamesWon,
    awayGamesWon: pm.awayGamesWon,
    winnerTeamId: pm.winnerTeamId,
    loserTeamId: pm.loserTeamId,
    createdAt: pm.createdAt.toISOString(),
    updatedAt: pm.updatedAt.toISOString(),
  };
}

function fixtureToDto(f: Fixture) {
  return {
    id: f.id,
    fixtureId: f.id,
    seasonId: f.seasonId,
    matchdayId: f.matchdayId,
    stage: f.stage,
    homeTeamId: f.homeTeamId,
    awayTeamId: f.awayTeamId,
    scheduledAt: f.scheduledAt.toISOString(),
    playedAt: f.playedAt?.toISOString() ?? null,
    status: f.status,
    homePointsAwarded: f.homePointsAwarded,
    awayPointsAwarded: f.awayPointsAwarded,
    winnerTeamId: f.winnerTeamId,
    loserTeamId: f.loserTeamId,
    createdAt: f.createdAt.toISOString(),
    updatedAt: f.updatedAt.toISOString(),
  };
}

function sanctionToDto(s: Sanction) {
  return {
    id: s.id,
    seasonId: s.seasonId,
    teamId: s.teamId,
    fixtureId: s.fixtureId,
    matchdayId: s.matchdayId,
    type: s.type,
    pointsDelta: s.pointsDelta,
    reason: s.reason,
    dedupeKey: s.dedupeKey,
    appliedByUserId: s.appliedByUserId,
    appliedAt: s.appliedAt.toISOString(),
    reversedAt: s.reversedAt?.toISOString() ?? null,
    createdAt: s.createdAt.toISOString(),
    updatedAt: s.updatedAt.toISOString(),
  };
}

function snapshotToDto(s: SeasonStandingsSnapshot) {
  return {
    id: s.id,
    seasonId: s.seasonId,
    teamId: s.teamId,
    matchesPlayed: s.matchesPlayed,
    points: s.points,
    gameDifference: s.gameDifference,
    gamesFor: s.gamesFor,
    gamesAgainst: s.gamesAgainst,
    sanctionsDelta: s.sanctionsDelta,
    rank: s.rank,
    recalculatedAt: s.recalculatedAt.toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Shared schema fragments
// ---------------------------------------------------------------------------

const pairMatchSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    fixtureId: { type: "string" },
    pairType: { type: "string" },
    homeLineupPairId: { type: ["string", "null"] },
    awayLineupPairId: { type: ["string", "null"] },
    pointsValue: { type: "number" },
    status: { type: "string" },
    homeSetsWon: { type: ["number", "null"] },
    awaySetsWon: { type: ["number", "null"] },
    homeGamesWon: { type: ["number", "null"] },
    awayGamesWon: { type: ["number", "null"] },
    winnerTeamId: { type: ["string", "null"] },
    loserTeamId: { type: ["string", "null"] },
    createdAt: { type: "string" },
    updatedAt: { type: "string" },
  },
} as const;

const fixtureResultSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    fixtureId: { type: "string" },
    seasonId: { type: "string" },
    matchdayId: { type: "string" },
    stage: { type: "string" },
    homeTeamId: { type: "string" },
    awayTeamId: { type: "string" },
    scheduledAt: { type: "string" },
    playedAt: { type: ["string", "null"] },
    status: { type: "string" },
    homePointsAwarded: { type: ["number", "null"] },
    awayPointsAwarded: { type: ["number", "null"] },
    winnerTeamId: { type: ["string", "null"] },
    loserTeamId: { type: ["string", "null"] },
    createdAt: { type: "string" },
    updatedAt: { type: "string" },
  },
} as const;

const sanctionSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    seasonId: { type: "string" },
    teamId: { type: "string" },
    fixtureId: { type: ["string", "null"] },
    matchdayId: { type: ["string", "null"] },
    type: { type: "string" },
    pointsDelta: { type: "number" },
    reason: { type: "string" },
    dedupeKey: { type: ["string", "null"] },
    appliedByUserId: { type: "string" },
    appliedAt: { type: "string" },
    reversedAt: { type: ["string", "null"] },
    createdAt: { type: "string" },
    updatedAt: { type: "string" },
  },
} as const;

const snapshotSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    seasonId: { type: "string" },
    teamId: { type: "string" },
    matchesPlayed: { type: "number" },
    points: { type: "number" },
    gameDifference: { type: "number" },
    gamesFor: { type: "number" },
    gamesAgainst: { type: "number" },
    sanctionsDelta: { type: "number" },
    rank: { type: ["number", "null"] },
    recalculatedAt: { type: "string" },
  },
} as const;

const errorSchema = {
  type: "object",
  properties: {
    error: {
      type: "object",
      properties: {
        code: { type: "string" },
        message: { type: "string" },
        details: { type: "object" },
      },
    },
  },
} as const;

// ---------------------------------------------------------------------------
// Route plugin
// ---------------------------------------------------------------------------

export async function resultsRoutes(fastify: FastifyInstance): Promise<void> {
  const fixtureRepo = new PrismaFixtureRepository(db);
  const lineupRepo = new PrismaLineupRepository(db);
  const pairMatchRepo = new PrismaPairMatchRepository(db);
  const sanctionRepo = new PrismaSanctionRepository(db);
  const standingsRepo = new PrismaStandingsRepository(db);
  const userRepo = new PrismaUserRepository(db);

  // POST /results/pair-matches — register or update a pair match result
  fastify.post("/results/pair-matches", {
    preHandler: [fastify.authenticate, requireAdmin()],
    schema: {
      tags: ["results"],
      summary: "Register pair match result",
      body: {
        type: "object",
        required: ["fixtureId", "pairType", "registeredByUserId"],
        properties: {
          fixtureId: { type: "string" },
          pairType: { type: "string" },
          homeLineupPairId: { type: "string" },
          awayLineupPairId: { type: "string" },
          homeSetsWon: { type: "number" },
          awaySetsWon: { type: "number" },
          homeGamesWon: { type: "number" },
          awayGamesWon: { type: "number" },
          registeredByUserId: { type: "string" },
        },
      },
      response: {
        201: { description: "Pair match result registered", ...pairMatchSchema },
        400: { description: "Validation error", ...errorSchema },
        404: { description: "Not found", ...errorSchema },
        409: { description: "Conflict", ...errorSchema },
      },
    },
  }, async (request, reply) => {
    const parseResult = RegisterPairMatchResultSchema.safeParse(request.body);
    if (!parseResult.success) throw parseResult.error;

    const pairMatch = await registerPairMatchResult(
      fixtureRepo, lineupRepo, pairMatchRepo, userRepo, parseResult.data
    );
    return reply.status(201).send(pairMatchToDto(pairMatch));
  });

  // GET /results/pair-matches?fixtureId= — list pair matches for a fixture
  fastify.get<{ Querystring: { fixtureId?: string } }>(
    "/results/pair-matches",
    {
      schema: {
        tags: ["results"],
        summary: "List pair match results",
        querystring: {
          type: "object",
          properties: {
            fixtureId: { type: "string" },
          },
        },
        response: {
          200: {
            description: "List of pair match results",
            type: "array",
            items: pairMatchSchema,
          },
        },
      },
    },
    async (request) => {
      const { fixtureId } = request.query;
      if (!fixtureId) return [];
      const pairMatches = await pairMatchRepo.findAllByFixture(fixtureId);
      return pairMatches.map(pairMatchToDto);
    }
  );

  // POST /fixtures/:id/close — close a fixture after all pair matches are played
  fastify.post<{ Params: { id: string } }>(
    "/fixtures/:id/close",
    {
      preHandler: [fastify.authenticate, requireAdmin()],
      schema: {
        tags: ["results"],
        summary: "Close fixture",
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" },
          },
        },
        body: {
          type: "object",
          required: ["closedByUserId"],
          properties: {
            closedByUserId: { type: "string" },
          },
        },
        response: {
          200: { description: "Fixture closed", ...fixtureResultSchema },
          400: { description: "Validation error", ...errorSchema },
          404: { description: "Fixture not found", ...errorSchema },
          409: { description: "Conflict", ...errorSchema },
        },
      },
    },
    async (request, reply) => {
      const parseResult = CloseFixtureSchema.safeParse(request.body);
      if (!parseResult.success) throw parseResult.error;

      const fixture = await closeFixture(fixtureRepo, pairMatchRepo, userRepo, {
        fixtureId: request.params.id,
        closedByUserId: parseResult.data.closedByUserId,
      });
      return reply.status(200).send(fixtureToDto(fixture));
    }
  );

  // POST /sanctions — apply a sanction to a team
  fastify.post("/sanctions", {
    preHandler: [fastify.authenticate, requireAdmin()],
    schema: {
      tags: ["results"],
      summary: "Apply sanction",
      body: {
        type: "object",
        required: ["seasonId", "teamId", "type", "pointsDelta", "reason", "appliedByUserId"],
        properties: {
          seasonId: { type: "string" },
          teamId: { type: "string" },
          fixtureId: { type: "string" },
          matchdayId: { type: "string" },
          type: { type: "string" },
          pointsDelta: { type: "number" },
          reason: { type: "string" },
          dedupeKey: { type: "string" },
          appliedByUserId: { type: "string" },
        },
      },
      response: {
        201: { description: "Sanction applied", ...sanctionSchema },
        400: { description: "Validation error", ...errorSchema },
        404: { description: "Not found", ...errorSchema },
        409: { description: "Duplicate sanction", ...errorSchema },
      },
    },
  }, async (request, reply) => {
    const parseResult = ApplySanctionSchema.safeParse(request.body);
    if (!parseResult.success) throw parseResult.error;

    const sanction = await applySanction(sanctionRepo, userRepo, parseResult.data);
    return reply.status(201).send(sanctionToDto(sanction));
  });

  // GET /sanctions?seasonId=&teamId= — list sanctions
  fastify.get<{ Querystring: { seasonId?: string; teamId?: string } }>(
    "/sanctions",
    {
      schema: {
        tags: ["results"],
        summary: "List sanctions",
        querystring: {
          type: "object",
          properties: {
            seasonId: { type: "string" },
            teamId: { type: "string" },
          },
        },
        response: {
          200: {
            description: "List of sanctions",
            type: "array",
            items: sanctionSchema,
          },
        },
      },
    },
    async (request) => {
      const { seasonId } = request.query;
      if (!seasonId) return [];
      const sanctions = await sanctionRepo.findAllActiveBySeason(seasonId);
      return sanctions.map(sanctionToDto);
    }
  );

  // POST /seasons/:id/standings/recalculate — trigger standings recalculation
  fastify.post<{ Params: { id: string } }>(
    "/seasons/:id/standings/recalculate",
    {
      preHandler: [fastify.authenticate, requireAdmin()],
      schema: {
        tags: ["results"],
        summary: "Recalculate season standings",
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" },
          },
        },
        response: {
          200: {
            description: "Recalculated standings",
            type: "array",
            items: snapshotSchema,
          },
          404: { description: "Season not found", ...errorSchema },
        },
      },
    },
    async (request, reply) => {
      const snapshots = await recalculateStandingsSnapshot(
        fixtureRepo, pairMatchRepo, sanctionRepo, standingsRepo,
        { seasonId: request.params.id }
      );
      return reply.status(200).send(snapshots.map(snapshotToDto));
    }
  );

  // GET /seasons/:id/standings — get current standings
  fastify.get<{ Params: { id: string } }>(
    "/seasons/:id/standings",
    {
      schema: {
        tags: ["results"],
        summary: "Get season standings",
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" },
          },
        },
        response: {
          200: {
            description: "Season standings",
            type: "array",
            items: snapshotSchema,
          },
        },
      },
    },
    async (request) => {
      const snapshots = await standingsRepo.findAllBySeason(request.params.id);
      return snapshots.map(snapshotToDto);
    }
  );
}
