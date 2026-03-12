import type { FastifyInstance } from "fastify";
import { db } from "../../../../shared/db/prisma";
import type { Matchday } from "../../domain/matchday";
import { MatchdayNotFoundError } from "../../domain/errors/matchdayErrors";
import { PrismaMatchdayRepository } from "../repositories/matchdayRepository";
import { PrismaSeasonRepository } from "../../../seasons/infrastructure/repositories/seasonRepository";
import { createMatchday } from "../../application/use-cases/createMatchday";
import { CreateMatchdaySchema } from "./matchdays.schema";
import { requireAdmin } from "../../../../shared/plugins/guards";

// ---------------------------------------------------------------------------
// Response DTO
// ---------------------------------------------------------------------------

type MatchdayResponseDto = {
  id: string;
  seasonId: string;
  number: number;
  stage: string;
  name: string;
  description: string | null;
  lineupDeadlineAt: string;
  lineupsPublishAt: string;
  scheduledDate: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
};

function toDto(matchday: Matchday): MatchdayResponseDto {
  return {
    id: matchday.id,
    seasonId: matchday.seasonId,
    number: matchday.number,
    stage: matchday.stage,
    name: matchday.name,
    description: matchday.description,
    lineupDeadlineAt: matchday.lineupDeadlineAt.toISOString(),
    lineupsPublishAt: matchday.lineupsPublishAt.toISOString(),
    scheduledDate: matchday.scheduledDate.toISOString(),
    status: matchday.status,
    createdAt: matchday.createdAt.toISOString(),
    updatedAt: matchday.updatedAt.toISOString(),
    closedAt: matchday.closedAt?.toISOString() ?? null,
  };
}

// ---------------------------------------------------------------------------
// Shared schema fragments
// ---------------------------------------------------------------------------

const matchdaySchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    seasonId: { type: "string" },
    number: { type: "number" },
    stage: { type: "string" },
    name: { type: "string" },
    description: { type: ["string", "null"] },
    lineupDeadlineAt: { type: "string" },
    lineupsPublishAt: { type: "string" },
    scheduledDate: { type: "string" },
    status: { type: "string" },
    closedAt: { type: ["string", "null"] },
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

export async function matchdaysRoutes(fastify: FastifyInstance): Promise<void> {
  const seasonRepo = new PrismaSeasonRepository(db);
  const matchdayRepo = new PrismaMatchdayRepository(db);

  // POST /matchdays — create a new matchday
  fastify.post("/matchdays", {
    preHandler: [fastify.authenticate, requireAdmin()],
    schema: {
      tags: ["matchdays"],
      summary: "Create matchday",
      body: {
        type: "object",
        required: ["seasonId", "number", "stage", "name", "lineupDeadlineAt", "lineupsPublishAt", "scheduledDate"],
        properties: {
          seasonId: { type: "string" },
          number: { type: "number" },
          stage: { type: "string" },
          name: { type: "string" },
          description: { type: "string" },
          lineupDeadlineAt: { type: "string", format: "date-time" },
          lineupsPublishAt: { type: "string", format: "date-time" },
          scheduledDate: { type: "string", format: "date-time" },
        },
      },
      response: {
        201: { description: "Matchday created", ...matchdaySchema },
        400: { description: "Validation error", ...errorSchema },
        404: { description: "Season not found", ...errorSchema },
      },
    },
  }, async (request, reply) => {
    const parseResult = CreateMatchdaySchema.safeParse(request.body);
    if (!parseResult.success) throw parseResult.error;

    const matchday = await createMatchday(seasonRepo, matchdayRepo, parseResult.data);
    return reply.status(201).send(toDto(matchday));
  });

  // GET /matchdays?seasonId=... — list matchdays for a season
  // seasonId is required to prevent unbounded queries
  fastify.get<{ Querystring: { seasonId?: string } }>(
    "/matchdays",
    {
      schema: {
        tags: ["matchdays"],
        summary: "List matchdays by season",
        querystring: {
          type: "object",
          properties: {
            seasonId: { type: "string" },
          },
        },
        response: {
          200: {
            description: "List of matchdays",
            type: "array",
            items: matchdaySchema,
          },
        },
      },
    },
    async (request) => {
      const { seasonId } = request.query;
      if (!seasonId) return [];
      const matchdays = await matchdayRepo.findAllBySeason(seasonId);
      return matchdays.map(toDto);
    }
  );

  // GET /matchdays/:id — get a single matchday
  fastify.get<{ Params: { id: string } }>(
    "/matchdays/:id",
    {
      schema: {
        tags: ["matchdays"],
        summary: "Get matchday",
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" },
          },
        },
        response: {
          200: { description: "Matchday", ...matchdaySchema },
          404: { description: "Matchday not found", ...errorSchema },
        },
      },
    },
    async (request) => {
      const matchday = await matchdayRepo.findById(request.params.id);
      if (matchday === null) throw new MatchdayNotFoundError(request.params.id);
      return toDto(matchday);
    }
  );
}
