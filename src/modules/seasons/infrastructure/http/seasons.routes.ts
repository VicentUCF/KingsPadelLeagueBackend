import type { FastifyInstance } from "fastify";
import { db } from "../../../../shared/db/prisma";
import type { Season } from "../../domain/season";
import { SeasonNotFoundError } from "../../domain/errors/seasonErrors";
import { PrismaSeasonRepository } from "../repositories/seasonRepository";
import { createSeason } from "../../application/use-cases/createSeason";
import { activateSeason } from "../../application/use-cases/activateSeason";
import { CreateSeasonSchema } from "./seasons.schema";
import { requireAdmin } from "../../../../shared/plugins/guards";

// ---------------------------------------------------------------------------
// Response DTO
// ---------------------------------------------------------------------------

type SeasonResponseDto = {
  id: string;
  name: string;
  slug: string;
  year: number;
  status: string;
  startsAt: string;
  endsAt: string | null;
  createdAt: string;
  updatedAt: string;
};

function toResponseDto(season: Season): SeasonResponseDto {
  return {
    id: season.id,
    name: season.name,
    slug: season.slug,
    year: season.year,
    status: season.status,
    startsAt: season.startsAt.toISOString(),
    endsAt: season.endsAt?.toISOString() ?? null,
    createdAt: season.createdAt.toISOString(),
    updatedAt: season.updatedAt.toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Shared schema fragments
// ---------------------------------------------------------------------------

const seasonSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    name: { type: "string" },
    slug: { type: "string" },
    year: { type: "number" },
    status: { type: "string", enum: ["DRAFT", "ACTIVE", "ARCHIVED"] },
    startsAt: { type: "string", format: "date-time" },
    endsAt: { type: ["string", "null"], format: "date-time" },
    createdAt: { type: "string", format: "date-time" },
    updatedAt: { type: "string", format: "date-time" },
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

export async function seasonsRoutes(fastify: FastifyInstance): Promise<void> {
  // Repository is instantiated once per plugin registration.
  // PrismaClient is a singleton so this is cheap.
  const repo = new PrismaSeasonRepository(db);

  // POST /seasons — create a new season in DRAFT
  fastify.post("/seasons", {
    preHandler: [fastify.authenticate, requireAdmin()],
    schema: {
      tags: ["seasons"],
      summary: "Create season",
      body: {
        type: "object",
        required: ["name", "slug", "year", "startsAt"],
        properties: {
          name: { type: "string" },
          slug: { type: "string" },
          year: { type: "number" },
          startsAt: { type: "string", format: "date-time" },
          endsAt: { type: "string", format: "date-time" },
        },
      },
      response: {
        201: { description: "Season created", ...seasonSchema },
        400: { description: "Validation error", ...errorSchema },
        409: { description: "Conflict", ...errorSchema },
      },
    },
  }, async (request, reply) => {
    const parseResult = CreateSeasonSchema.safeParse(request.body);
    if (!parseResult.success) {
      throw parseResult.error;
    }

    const season = await createSeason(repo, parseResult.data);
    return reply.status(201).send(toResponseDto(season));
  });

  // POST /seasons/:id/activate — transition a DRAFT season to ACTIVE
  fastify.post<{ Params: { id: string } }>(
    "/seasons/:id/activate",
    {
      preHandler: [fastify.authenticate, requireAdmin()],
      schema: {
        tags: ["seasons"],
        summary: "Activate season",
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" },
          },
        },
        response: {
          200: { description: "Season activated", ...seasonSchema },
          404: { description: "Season not found", ...errorSchema },
          409: { description: "Conflict", ...errorSchema },
        },
      },
    },
    async (request, reply) => {
      const season = await activateSeason(repo, { seasonId: request.params.id });
      return reply.status(200).send(toResponseDto(season));
    }
  );

  // GET /seasons — list all seasons ordered by year desc
  fastify.get("/seasons", {
    schema: {
      tags: ["seasons"],
      summary: "List seasons",
      response: {
        200: {
          description: "List of seasons",
          type: "array",
          items: seasonSchema,
        },
      },
    },
  }, async () => {
    const seasons = await repo.findAll();
    return seasons.map(toResponseDto);
  });

  // GET /seasons/:id — get a single season by id
  fastify.get<{ Params: { id: string } }>(
    "/seasons/:id",
    {
      schema: {
        tags: ["seasons"],
        summary: "Get season",
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" },
          },
        },
        response: {
          200: { description: "Season", ...seasonSchema },
          404: { description: "Season not found", ...errorSchema },
        },
      },
    },
    async (request) => {
      const season = await repo.findById(request.params.id);
      if (season === null) {
        throw new SeasonNotFoundError(request.params.id);
      }
      return toResponseDto(season);
    }
  );
}
