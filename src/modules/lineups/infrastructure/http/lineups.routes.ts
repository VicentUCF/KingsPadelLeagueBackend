import type { FastifyInstance } from "fastify";
import { db } from "../../../../shared/db/prisma";
import type { Lineup, LineupPair } from "../../domain/lineup";
import { LineupNotFoundError } from "../../domain/errors/lineupErrors";
import { PrismaLineupRepository } from "../repositories/lineupRepository";
import { PrismaMatchdayRepository } from "../../../matchdays/infrastructure/repositories/matchdayRepository";
import { PrismaFixtureRepository } from "../../../fixtures/infrastructure/repositories/fixtureRepository";
import { PrismaMembershipRepository } from "../../../roster/infrastructure/repositories/membershipRepository";
import { PrismaUserRepository } from "../../../users/infrastructure/repositories/userRepository";
import { submitLineup } from "../../application/use-cases/submitLineup";
import { lockLineup } from "../../application/use-cases/lockLineup";
import { publishLineup } from "../../application/use-cases/publishLineup";
import { forceLineupChange } from "../../application/use-cases/forceLineupChange";
import {
  SubmitLineupSchema,
  LockLineupSchema,
  PublishLineupSchema,
  ForceLineupChangeSchema,
} from "./lineups.schema";
import { requireAdmin, requireTeamPresidentOrDelegate } from "../../../../shared/plugins/guards";

// ---------------------------------------------------------------------------
// Response DTOs
// ---------------------------------------------------------------------------

type PairDto = {
  id: string;
  pairType: string;
  playerOneId: string;
  playerTwoId: string;
};

type LineupResponseDto = {
  id: string;
  fixtureId: string;
  teamId: string;
  submittedByUserId: string;
  lastModifiedByUserId: string | null;
  submittedAt: string | null;
  lockedAt: string | null;
  publishedAt: string | null;
  status: string;
  isAdminOverride: boolean;
  overrideReason: string | null;
  version: number;
  pairs: PairDto[];
  createdAt: string;
  updatedAt: string;
};

function pairToDto(p: LineupPair): PairDto {
  return {
    id: p.id,
    pairType: p.pairType,
    playerOneId: p.playerOneId,
    playerTwoId: p.playerTwoId,
  };
}

function toDto(lineup: Lineup): LineupResponseDto {
  return {
    id: lineup.id,
    fixtureId: lineup.fixtureId,
    teamId: lineup.teamId,
    submittedByUserId: lineup.submittedByUserId,
    lastModifiedByUserId: lineup.lastModifiedByUserId,
    submittedAt: lineup.submittedAt?.toISOString() ?? null,
    lockedAt: lineup.lockedAt?.toISOString() ?? null,
    publishedAt: lineup.publishedAt?.toISOString() ?? null,
    status: lineup.status,
    isAdminOverride: lineup.isAdminOverride,
    overrideReason: lineup.overrideReason,
    version: lineup.version,
    pairs: lineup.pairs.map(pairToDto),
    createdAt: lineup.createdAt.toISOString(),
    updatedAt: lineup.updatedAt.toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Shared schema fragments
// ---------------------------------------------------------------------------

const pairSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    pairType: { type: "string" },
    playerOneId: { type: "string" },
    playerTwoId: { type: "string" },
  },
} as const;

const lineupSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    fixtureId: { type: "string" },
    teamId: { type: "string" },
    submittedByUserId: { type: "string" },
    lastModifiedByUserId: { type: ["string", "null"] },
    submittedAt: { type: ["string", "null"] },
    lockedAt: { type: ["string", "null"] },
    publishedAt: { type: ["string", "null"] },
    status: { type: "string" },
    isAdminOverride: { type: "boolean" },
    overrideReason: { type: ["string", "null"] },
    version: { type: "number" },
    pairs: { type: "array", items: pairSchema },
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

export async function lineupsRoutes(fastify: FastifyInstance): Promise<void> {
  const matchdayRepo = new PrismaMatchdayRepository(db);
  const fixtureRepo = new PrismaFixtureRepository(db);
  const membershipRepo = new PrismaMembershipRepository(db);
  const lineupRepo = new PrismaLineupRepository(db);
  const userRepo = new PrismaUserRepository(db);

  // POST /lineups — submit (create or re-submit) a lineup
  fastify.post("/lineups", {
    preHandler: [fastify.authenticate, requireTeamPresidentOrDelegate((r) => (r.body as { teamId?: string }).teamId)],
    schema: {
      tags: ["lineups"],
      summary: "Submit lineup",
      body: {
        type: "object",
        required: ["fixtureId", "teamId", "submittedByUserId", "pairs"],
        properties: {
          fixtureId: { type: "string" },
          teamId: { type: "string" },
          submittedByUserId: { type: "string" },
          pairs: {
            type: "array",
            items: {
              type: "object",
              required: ["pairType", "playerOneId", "playerTwoId"],
              properties: {
                pairType: { type: "string" },
                playerOneId: { type: "string" },
                playerTwoId: { type: "string" },
              },
            },
          },
        },
      },
      response: {
        201: { description: "Lineup submitted", ...lineupSchema },
        400: { description: "Validation error", ...errorSchema },
        404: { description: "Not found", ...errorSchema },
        409: { description: "Conflict", ...errorSchema },
        422: { description: "Business rule violation", ...errorSchema },
      },
    },
  }, async (request, reply) => {
    const parseResult = SubmitLineupSchema.safeParse(request.body);
    if (!parseResult.success) throw parseResult.error;

    const lineup = await submitLineup(
      fixtureRepo,
      matchdayRepo,
      membershipRepo,
      lineupRepo,
      userRepo,
      parseResult.data
    );
    return reply.status(201).send(toDto(lineup));
  });

  // POST /lineups/:id/lock — lock a SUBMITTED lineup after deadline
  fastify.post<{ Params: { id: string } }>(
    "/lineups/:id/lock",
    {
      preHandler: [fastify.authenticate, requireAdmin()],
      schema: {
        tags: ["lineups"],
        summary: "Lock lineup",
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" },
          },
        },
        body: {
          type: "object",
          required: ["lockedByUserId"],
          properties: {
            lockedByUserId: { type: "string" },
          },
        },
        response: {
          200: { description: "Lineup locked", ...lineupSchema },
          400: { description: "Validation error", ...errorSchema },
          404: { description: "Lineup not found", ...errorSchema },
          409: { description: "Conflict", ...errorSchema },
        },
      },
    },
    async (request, reply) => {
      const parseResult = LockLineupSchema.safeParse(request.body);
      if (!parseResult.success) throw parseResult.error;

      const lineup = await lockLineup(lineupRepo, userRepo, {
        lineupId: request.params.id,
        lockedByUserId: parseResult.data.lockedByUserId,
      });
      return reply.status(200).send(toDto(lineup));
    }
  );

  // POST /lineups/:id/publish — publish a LOCKED lineup
  fastify.post<{ Params: { id: string } }>(
    "/lineups/:id/publish",
    {
      preHandler: [fastify.authenticate, requireAdmin()],
      schema: {
        tags: ["lineups"],
        summary: "Publish lineup",
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" },
          },
        },
        body: {
          type: "object",
          required: ["publishedByUserId"],
          properties: {
            publishedByUserId: { type: "string" },
          },
        },
        response: {
          200: { description: "Lineup published", ...lineupSchema },
          400: { description: "Validation error", ...errorSchema },
          404: { description: "Lineup not found", ...errorSchema },
          409: { description: "Conflict", ...errorSchema },
        },
      },
    },
    async (request, reply) => {
      const parseResult = PublishLineupSchema.safeParse(request.body);
      if (!parseResult.success) throw parseResult.error;

      const lineup = await publishLineup(lineupRepo, userRepo, {
        lineupId: request.params.id,
        publishedByUserId: parseResult.data.publishedByUserId,
      });
      return reply.status(200).send(toDto(lineup));
    }
  );

  // POST /lineups/:id/force-change — admin override after deadline
  fastify.post<{ Params: { id: string } }>(
    "/lineups/:id/force-change",
    {
      preHandler: [fastify.authenticate, requireAdmin()],
      schema: {
        tags: ["lineups"],
        summary: "Force lineup change",
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" },
          },
        },
        body: {
          type: "object",
          required: ["pairs", "overrideByUserId", "overrideReason"],
          properties: {
            pairs: {
              type: "array",
              items: {
                type: "object",
                required: ["pairType", "playerOneId", "playerTwoId"],
                properties: {
                  pairType: { type: "string" },
                  playerOneId: { type: "string" },
                  playerTwoId: { type: "string" },
                },
              },
            },
            overrideByUserId: { type: "string" },
            overrideReason: { type: "string" },
          },
        },
        response: {
          200: { description: "Lineup updated", ...lineupSchema },
          400: { description: "Validation error", ...errorSchema },
          404: { description: "Lineup not found", ...errorSchema },
        },
      },
    },
    async (request, reply) => {
      const parseResult = ForceLineupChangeSchema.safeParse(request.body);
      if (!parseResult.success) throw parseResult.error;

      const lineup = await forceLineupChange(
        lineupRepo,
        fixtureRepo,
        membershipRepo,
        userRepo,
        { lineupId: request.params.id, ...parseResult.data }
      );
      return reply.status(200).send(toDto(lineup));
    }
  );

  // GET /lineups?fixtureId= — list lineups for a fixture
  fastify.get<{ Querystring: { fixtureId?: string } }>(
    "/lineups",
    {
      schema: {
        tags: ["lineups"],
        summary: "List lineups by fixture",
        querystring: {
          type: "object",
          properties: {
            fixtureId: { type: "string" },
          },
        },
        response: {
          200: {
            description: "List of lineups",
            type: "array",
            items: lineupSchema,
          },
        },
      },
    },
    async (request) => {
      const { fixtureId } = request.query;
      if (!fixtureId) return [];
      const lineups = await lineupRepo.findAllByFixture(fixtureId);
      return lineups.map(toDto);
    }
  );

  // GET /lineups/:id — get a single lineup with pairs
  fastify.get<{ Params: { id: string } }>(
    "/lineups/:id",
    {
      schema: {
        tags: ["lineups"],
        summary: "Get lineup",
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" },
          },
        },
        response: {
          200: { description: "Lineup", ...lineupSchema },
          404: { description: "Lineup not found", ...errorSchema },
        },
      },
    },
    async (request) => {
      const lineup = await lineupRepo.findById(request.params.id);
      if (lineup === null) throw new LineupNotFoundError(request.params.id);
      return toDto(lineup);
    }
  );
}
