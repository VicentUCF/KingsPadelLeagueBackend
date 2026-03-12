import type { FastifyInstance } from "fastify";
import { db } from "../../../../shared/db/prisma";
import { PrismaUserRepository } from "../../../users/infrastructure/repositories/userRepository";
import { PrismaPlayerRepository } from "../../../players/infrastructure/repositories/playerRepository";
import { PrismaMatchdayRepository } from "../../../matchdays/infrastructure/repositories/matchdayRepository";
import { PrismaMvpElectionRepository } from "../repositories/mvpElectionRepository";
import { PrismaMvpNominationRepository } from "../repositories/mvpNominationRepository";
import { PrismaMvpVoteRepository } from "../repositories/mvpVoteRepository";
import { createMvpElection } from "../../application/use-cases/createMvpElection";
import { advanceMvpElection } from "../../application/use-cases/advanceMvpElection";
import { nominateMvp } from "../../application/use-cases/nominateMvp";
import { voteInternalMvp } from "../../application/use-cases/voteInternalMvp";
import { votePublicMvp } from "../../application/use-cases/votePublicMvp";
import { closeMvpElection } from "../../application/use-cases/closeMvpElection";
import {
  CreateMvpElectionSchema,
  AdvanceMvpElectionSchema,
  NominateMvpSchema,
  VoteInternalMvpSchema,
  VotePublicMvpSchema,
  CloseMvpElectionSchema,
} from "./mvp.schema";
import { requireAdmin, requireTeamPresidentOrDelegate } from "../../../../shared/plugins/guards";
import type { MvpElection } from "../../domain/mvpElection";
import type { MvpNomination } from "../../domain/mvpNomination";
import type { MvpVote } from "../../domain/mvpVote";

// ---------------------------------------------------------------------------
// Response DTOs
// ---------------------------------------------------------------------------

function electionToDto(e: MvpElection) {
  return {
    id: e.id,
    seasonId: e.seasonId,
    matchdayId: e.matchdayId,
    status: e.status,
    internalVotingOpensAt: e.internalVotingOpensAt.toISOString(),
    internalVotingClosesAt: e.internalVotingClosesAt.toISOString(),
    publicVotingOpensAt: e.publicVotingOpensAt.toISOString(),
    publicVotingClosesAt: e.publicVotingClosesAt.toISOString(),
    winnerPlayerId: e.winnerPlayerId,
    closedAt: e.closedAt?.toISOString() ?? null,
    version: e.version,
    createdAt: e.createdAt.toISOString(),
    updatedAt: e.updatedAt.toISOString(),
  };
}

function nominationToDto(n: MvpNomination) {
  return {
    id: n.id,
    seasonId: n.seasonId,
    matchdayId: n.matchdayId,
    mvpElectionId: n.mvpElectionId,
    teamId: n.teamId,
    playerId: n.playerId,
    nominatedByUserId: n.nominatedByUserId,
    createdAt: n.createdAt.toISOString(),
    updatedAt: n.updatedAt.toISOString(),
  };
}

function voteToDto(v: MvpVote) {
  return {
    id: v.id,
    seasonId: v.seasonId,
    matchdayId: v.matchdayId,
    mvpElectionId: v.mvpElectionId,
    voterUserId: v.voterUserId,
    votedPlayerId: v.votedPlayerId,
    sourceTeamId: v.sourceTeamId,
    voteType: v.voteType,
    createdAt: v.createdAt.toISOString(),
    updatedAt: v.updatedAt.toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Shared schema fragments
// ---------------------------------------------------------------------------

const electionSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    seasonId: { type: "string" },
    matchdayId: { type: "string" },
    status: { type: "string" },
    internalVotingOpensAt: { type: "string" },
    internalVotingClosesAt: { type: "string" },
    publicVotingOpensAt: { type: "string" },
    publicVotingClosesAt: { type: "string" },
    winnerPlayerId: { type: ["string", "null"] },
    closedAt: { type: ["string", "null"] },
    version: { type: "number" },
    createdAt: { type: "string" },
    updatedAt: { type: "string" },
  },
} as const;

const nominationSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    seasonId: { type: "string" },
    matchdayId: { type: "string" },
    mvpElectionId: { type: "string" },
    teamId: { type: "string" },
    playerId: { type: "string" },
    nominatedByUserId: { type: "string" },
    createdAt: { type: "string" },
    updatedAt: { type: "string" },
  },
} as const;

const voteSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    seasonId: { type: "string" },
    matchdayId: { type: "string" },
    mvpElectionId: { type: "string" },
    voterUserId: { type: "string" },
    votedPlayerId: { type: "string" },
    sourceTeamId: { type: ["string", "null"] },
    voteType: { type: "string" },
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

export async function mvpRoutes(fastify: FastifyInstance): Promise<void> {
  const electionRepo = new PrismaMvpElectionRepository(db);
  const nominationRepo = new PrismaMvpNominationRepository(db);
  const voteRepo = new PrismaMvpVoteRepository(db);
  const userRepo = new PrismaUserRepository(db);
  const playerRepo = new PrismaPlayerRepository(db);
  const matchdayRepo = new PrismaMatchdayRepository(db);

  // POST /mvp/elections — create election
  fastify.post("/mvp/elections", {
    preHandler: [fastify.authenticate, requireAdmin()],
    schema: {
      tags: ["mvp"],
      summary: "Create MVP election",
      body: {
        type: "object",
        required: ["matchdayId", "createdByUserId", "internalVotingOpensAt", "internalVotingClosesAt", "publicVotingOpensAt", "publicVotingClosesAt"],
        properties: {
          matchdayId: { type: "string" },
          createdByUserId: { type: "string" },
          internalVotingOpensAt: { type: "string", format: "date-time" },
          internalVotingClosesAt: { type: "string", format: "date-time" },
          publicVotingOpensAt: { type: "string", format: "date-time" },
          publicVotingClosesAt: { type: "string", format: "date-time" },
        },
      },
      response: {
        201: { description: "MVP election created", ...electionSchema },
        400: { description: "Validation error", ...errorSchema },
        404: { description: "Matchday not found", ...errorSchema },
        409: { description: "Election already exists", ...errorSchema },
      },
    },
  }, async (request, reply) => {
    const parse = CreateMvpElectionSchema.safeParse(request.body);
    if (!parse.success) throw parse.error;

    const election = await createMvpElection(
      electionRepo, matchdayRepo, userRepo, parse.data
    );
    return reply.status(201).send(electionToDto(election));
  });

  // GET /mvp/elections?matchdayId= — get election by matchday
  fastify.get<{ Querystring: { matchdayId?: string } }>(
    "/mvp/elections",
    {
      schema: {
        tags: ["mvp"],
        summary: "List MVP elections by matchday",
        querystring: {
          type: "object",
          properties: {
            matchdayId: { type: "string" },
          },
        },
        response: {
          200: {
            description: "List of elections",
            type: "array",
            items: electionSchema,
          },
        },
      },
    },
    async (request) => {
      const { matchdayId } = request.query;
      if (!matchdayId) return [];
      const election = await electionRepo.findByMatchday(matchdayId);
      return election ? [electionToDto(election)] : [];
    }
  );

  // GET /mvp/elections/:id
  fastify.get<{ Params: { id: string } }>(
    "/mvp/elections/:id",
    {
      schema: {
        tags: ["mvp"],
        summary: "Get MVP election",
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" },
          },
        },
        response: {
          200: { description: "MVP election", ...electionSchema },
          404: { description: "Election not found", ...errorSchema },
        },
      },
    },
    async (request, reply) => {
      const election = await electionRepo.findById(request.params.id);
      if (!election) return reply.status(404).send({ error: { code: "MVP_ELECTION_NOT_FOUND", message: `MVP election '${request.params.id}' not found` } });
      return electionToDto(election);
    }
  );

  // POST /mvp/elections/:id/advance — advance status
  fastify.post<{ Params: { id: string } }>(
    "/mvp/elections/:id/advance",
    {
      preHandler: [fastify.authenticate, requireAdmin()],
      schema: {
        tags: ["mvp"],
        summary: "Advance MVP election status",
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" },
          },
        },
        body: {
          type: "object",
          required: ["advancedByUserId"],
          properties: {
            advancedByUserId: { type: "string" },
          },
        },
        response: {
          200: { description: "Election advanced", ...electionSchema },
          400: { description: "Validation error", ...errorSchema },
          404: { description: "Election not found", ...errorSchema },
          409: { description: "Conflict", ...errorSchema },
        },
      },
    },
    async (request) => {
      const parse = AdvanceMvpElectionSchema.safeParse(request.body);
      if (!parse.success) throw parse.error;

      const election = await advanceMvpElection(electionRepo, userRepo, {
        electionId: request.params.id,
        advancedByUserId: parse.data.advancedByUserId,
      });
      return electionToDto(election);
    }
  );

  // POST /mvp/elections/:id/nominate — nominate a player
  fastify.post<{ Params: { id: string } }>(
    "/mvp/elections/:id/nominate",
    {
      preHandler: [fastify.authenticate, requireTeamPresidentOrDelegate((r) => (r.body as { teamId?: string }).teamId)],
      schema: {
        tags: ["mvp"],
        summary: "Nominate player for MVP",
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" },
          },
        },
        body: {
          type: "object",
          required: ["teamId", "playerId", "nominatedByUserId"],
          properties: {
            teamId: { type: "string" },
            playerId: { type: "string" },
            nominatedByUserId: { type: "string" },
          },
        },
        response: {
          201: { description: "Nomination created", ...nominationSchema },
          400: { description: "Validation error", ...errorSchema },
          404: { description: "Not found", ...errorSchema },
          409: { description: "Already nominated", ...errorSchema },
        },
      },
    },
    async (request, reply) => {
      const parse = NominateMvpSchema.safeParse(request.body);
      if (!parse.success) throw parse.error;

      const nomination = await nominateMvp(
        electionRepo, nominationRepo, playerRepo, userRepo, {
          electionId: request.params.id,
          teamId: parse.data.teamId,
          playerId: parse.data.playerId,
          nominatedByUserId: parse.data.nominatedByUserId,
        }
      );
      return reply.status(201).send(nominationToDto(nomination));
    }
  );

  // GET /mvp/elections/:id/nominations — list nominations
  fastify.get<{ Params: { id: string } }>(
    "/mvp/elections/:id/nominations",
    {
      schema: {
        tags: ["mvp"],
        summary: "List MVP nominations",
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" },
          },
        },
        response: {
          200: {
            description: "List of nominations",
            type: "array",
            items: nominationSchema,
          },
        },
      },
    },
    async (request) => {
      const nominations = await nominationRepo.findAllByElection(request.params.id);
      return nominations.map(nominationToDto);
    }
  );

  // POST /mvp/elections/:id/vote/internal — internal vote (team president/delegate only)
  fastify.post<{ Params: { id: string } }>(
    "/mvp/elections/:id/vote/internal",
    {
      preHandler: [fastify.authenticate, requireTeamPresidentOrDelegate((r) => (r.body as { sourceTeamId?: string }).sourceTeamId)],
      schema: {
        tags: ["mvp"],
        summary: "Cast internal MVP vote",
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" },
          },
        },
        body: {
          type: "object",
          required: ["voterUserId", "votedPlayerId", "sourceTeamId"],
          properties: {
            voterUserId: { type: "string" },
            votedPlayerId: { type: "string" },
            sourceTeamId: { type: "string" },
          },
        },
        response: {
          201: { description: "Vote recorded", ...voteSchema },
          400: { description: "Validation error", ...errorSchema },
          404: { description: "Not found", ...errorSchema },
          409: { description: "Already voted", ...errorSchema },
        },
      },
    },
    async (request, reply) => {
      const parse = VoteInternalMvpSchema.safeParse(request.body);
      if (!parse.success) throw parse.error;

      const vote = await voteInternalMvp(
        electionRepo, nominationRepo, voteRepo, userRepo, {
          electionId: request.params.id,
          voterUserId: parse.data.voterUserId,
          votedPlayerId: parse.data.votedPlayerId,
          sourceTeamId: parse.data.sourceTeamId,
        }
      );
      return reply.status(201).send(voteToDto(vote));
    }
  );

  // POST /mvp/elections/:id/vote/public — public vote (any authenticated user)
  fastify.post<{ Params: { id: string } }>(
    "/mvp/elections/:id/vote/public",
    {
      preHandler: [fastify.authenticate],
      schema: {
        tags: ["mvp"],
        summary: "Cast public MVP vote",
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" },
          },
        },
        body: {
          type: "object",
          required: ["voterUserId", "votedPlayerId"],
          properties: {
            voterUserId: { type: "string" },
            votedPlayerId: { type: "string" },
          },
        },
        response: {
          201: { description: "Vote recorded", ...voteSchema },
          400: { description: "Validation error", ...errorSchema },
          404: { description: "Not found", ...errorSchema },
          409: { description: "Already voted", ...errorSchema },
        },
      },
    },
    async (request, reply) => {
      const parse = VotePublicMvpSchema.safeParse(request.body);
      if (!parse.success) throw parse.error;

      const vote = await votePublicMvp(
        electionRepo, nominationRepo, voteRepo, userRepo, {
          electionId: request.params.id,
          voterUserId: parse.data.voterUserId,
          votedPlayerId: parse.data.votedPlayerId,
        }
      );
      return reply.status(201).send(voteToDto(vote));
    }
  );

  // GET /mvp/elections/:id/votes — list votes (admin only)
  fastify.get<{ Params: { id: string } }>(
    "/mvp/elections/:id/votes",
    {
      preHandler: [fastify.authenticate, requireAdmin()],
      schema: {
        tags: ["mvp"],
        summary: "List MVP votes",
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" },
          },
        },
        response: {
          200: {
            description: "List of votes",
            type: "array",
            items: voteSchema,
          },
        },
      },
    },
    async (request) => {
      const votes = await voteRepo.findAllByElection(request.params.id);
      return votes.map(voteToDto);
    }
  );

  // POST /mvp/elections/:id/close — close election and determine winner
  fastify.post<{ Params: { id: string } }>(
    "/mvp/elections/:id/close",
    {
      preHandler: [fastify.authenticate, requireAdmin()],
      schema: {
        tags: ["mvp"],
        summary: "Close MVP election",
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
          200: { description: "Election closed", ...electionSchema },
          400: { description: "Validation error", ...errorSchema },
          404: { description: "Election not found", ...errorSchema },
          409: { description: "Conflict", ...errorSchema },
        },
      },
    },
    async (request) => {
      const parse = CloseMvpElectionSchema.safeParse(request.body);
      if (!parse.success) throw parse.error;

      const election = await closeMvpElection(
        electionRepo, nominationRepo, voteRepo, userRepo, {
          electionId: request.params.id,
          closedByUserId: parse.data.closedByUserId,
        }
      );
      return electionToDto(election);
    }
  );
}
