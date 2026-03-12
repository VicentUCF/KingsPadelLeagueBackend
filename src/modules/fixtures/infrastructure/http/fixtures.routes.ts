import type { FastifyInstance } from "fastify";
import { db } from "../../../../shared/db/prisma";
import type { Fixture } from "../../domain/fixture";
import { FixtureNotFoundError } from "../../domain/errors/fixtureErrors";
import { PrismaFixtureRepository } from "../repositories/fixtureRepository";
import { PrismaMatchdayRepository } from "../../../matchdays/infrastructure/repositories/matchdayRepository";
import { PrismaTeamRepository } from "../../../teams/infrastructure/repositories/teamRepository";
import { createFixture } from "../../application/use-cases/createFixture";
import { CreateFixtureSchema } from "./fixtures.schema";
import { requireAdmin } from "../../../../shared/plugins/guards";

// ---------------------------------------------------------------------------
// Response DTO
// ---------------------------------------------------------------------------

type FixtureResponseDto = {
  id: string;
  seasonId: string;
  matchdayId: string;
  stage: string;
  homeTeamId: string;
  awayTeamId: string;
  scheduledAt: string;
  playedAt: string | null;
  status: string;
  homePointsAwarded: number | null;
  awayPointsAwarded: number | null;
  winnerTeamId: string | null;
  loserTeamId: string | null;
  isForfeit: boolean;
  forfeitReason: string | null;
  createdAt: string;
  updatedAt: string;
  canceledAt: string | null;
};

function toDto(fixture: Fixture): FixtureResponseDto {
  return {
    id: fixture.id,
    seasonId: fixture.seasonId,
    matchdayId: fixture.matchdayId,
    stage: fixture.stage,
    homeTeamId: fixture.homeTeamId,
    awayTeamId: fixture.awayTeamId,
    scheduledAt: fixture.scheduledAt.toISOString(),
    playedAt: fixture.playedAt?.toISOString() ?? null,
    status: fixture.status,
    homePointsAwarded: fixture.homePointsAwarded,
    awayPointsAwarded: fixture.awayPointsAwarded,
    winnerTeamId: fixture.winnerTeamId,
    loserTeamId: fixture.loserTeamId,
    isForfeit: fixture.isForfeit,
    forfeitReason: fixture.forfeitReason,
    createdAt: fixture.createdAt.toISOString(),
    updatedAt: fixture.updatedAt.toISOString(),
    canceledAt: fixture.canceledAt?.toISOString() ?? null,
  };
}

// ---------------------------------------------------------------------------
// Shared schema fragments
// ---------------------------------------------------------------------------

const fixtureSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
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
    isForfeit: { type: "boolean" },
    forfeitReason: { type: ["string", "null"] },
    canceledAt: { type: ["string", "null"] },
    createdAt: { type: "string" },
    updatedAt: { type: "string" },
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

export async function fixturesRoutes(fastify: FastifyInstance): Promise<void> {
  const matchdayRepo = new PrismaMatchdayRepository(db);
  const teamRepo = new PrismaTeamRepository(db);
  const fixtureRepo = new PrismaFixtureRepository(db);

  // POST /fixtures — create a fixture for a matchday
  fastify.post("/fixtures", {
    preHandler: [fastify.authenticate, requireAdmin()],
    schema: {
      tags: ["fixtures"],
      summary: "Create fixture",
      body: {
        type: "object",
        required: ["matchdayId", "homeTeamId", "awayTeamId", "scheduledAt"],
        properties: {
          matchdayId: { type: "string" },
          homeTeamId: { type: "string" },
          awayTeamId: { type: "string" },
          scheduledAt: { type: "string", format: "date-time" },
          stage: { type: "string" },
        },
      },
      response: {
        201: { description: "Fixture created", ...fixtureSchema },
        400: { description: "Validation error", ...errorSchema },
        404: { description: "Matchday or team not found", ...errorSchema },
      },
    },
  }, async (request, reply) => {
    const parseResult = CreateFixtureSchema.safeParse(request.body);
    if (!parseResult.success) throw parseResult.error;

    const fixture = await createFixture(
      matchdayRepo,
      teamRepo,
      fixtureRepo,
      parseResult.data
    );
    return reply.status(201).send(toDto(fixture));
  });

  // GET /fixtures?matchdayId=... — list fixtures for a matchday
  // matchdayId required to prevent unbounded queries
  fastify.get<{ Querystring: { matchdayId?: string } }>(
    "/fixtures",
    {
      schema: {
        tags: ["fixtures"],
        summary: "List fixtures by matchday",
        querystring: {
          type: "object",
          properties: {
            matchdayId: { type: "string" },
          },
        },
        response: {
          200: {
            description: "List of fixtures",
            type: "array",
            items: fixtureSchema,
          },
        },
      },
    },
    async (request) => {
      const { matchdayId } = request.query;
      if (!matchdayId) return [];
      const fixtures = await fixtureRepo.findAllByMatchday(matchdayId);
      return fixtures.map(toDto);
    }
  );

  // GET /fixtures/:id — get a single fixture
  fastify.get<{ Params: { id: string } }>(
    "/fixtures/:id",
    {
      schema: {
        tags: ["fixtures"],
        summary: "Get fixture",
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" },
          },
        },
        response: {
          200: { description: "Fixture", ...fixtureSchema },
          404: { description: "Fixture not found", ...errorSchema },
        },
      },
    },
    async (request) => {
      const fixture = await fixtureRepo.findById(request.params.id);
      if (fixture === null) throw new FixtureNotFoundError(request.params.id);
      return toDto(fixture);
    }
  );
}
