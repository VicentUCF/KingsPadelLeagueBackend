import type { FastifyInstance } from "fastify";
import { db } from "../../../../shared/db/prisma";
import type { RosterChangeRequest } from "../../domain/rosterChange";
import type { GuestApprovalRequest } from "../../domain/guestRequest";
import type { TeamMembership } from "../../domain/membership";
import { PrismaMembershipRepository } from "../repositories/membershipRepository";
import { PrismaRosterChangeRepository } from "../repositories/rosterChangeRepository";
import { PrismaGuestRequestRepository } from "../repositories/guestRequestRepository";
import { PrismaSeasonRepository } from "../../../seasons/infrastructure/repositories/seasonRepository";
import { PrismaTeamRepository } from "../../../teams/infrastructure/repositories/teamRepository";
import { PrismaPlayerRepository } from "../../../players/infrastructure/repositories/playerRepository";
import { PrismaUserRepository } from "../../../users/infrastructure/repositories/userRepository";
import { PrismaFixtureRepository } from "../../../fixtures/infrastructure/repositories/fixtureRepository";
import { proposeRosterChange } from "../../application/use-cases/proposeRosterChange";
import { approveRosterChange } from "../../application/use-cases/approveRosterChange";
import { requestGuestPlayer } from "../../application/use-cases/requestGuestPlayer";
import { approveGuestPlayer } from "../../application/use-cases/approveGuestPlayer";
import { RosterChangeRequestNotFoundError } from "../../domain/errors/rosterErrors";
import { GuestRequestNotFoundError } from "../../domain/errors/rosterErrors";
import {
  ProposeRosterChangeSchema,
  RosterChangeDecisionSchema,
  RequestGuestPlayerSchema,
  GuestDecisionSchema,
} from "./roster.schema";
import { requireAdmin, requireTeamPresidentOrDelegate } from "../../../../shared/plugins/guards";

// ---------------------------------------------------------------------------
// Response DTOs
// ---------------------------------------------------------------------------

function toRosterChangeDto(r: RosterChangeRequest) {
  return {
    id: r.id,
    seasonId: r.seasonId,
    teamId: r.teamId,
    playerId: r.playerId,
    actionType: r.actionType,
    requestedByUserId: r.requestedByUserId,
    justification: r.justification,
    effectiveFrom: r.effectiveFrom.toISOString(),
    status: r.status,
    decidedByUserId: r.decidedByUserId,
    decidedAt: r.decidedAt?.toISOString() ?? null,
    decisionNotes: r.decisionNotes,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

function toGuestRequestDto(r: GuestApprovalRequest) {
  return {
    id: r.id,
    seasonId: r.seasonId,
    fixtureId: r.fixtureId,
    teamId: r.teamId,
    playerId: r.playerId,
    requestedByUserId: r.requestedByUserId,
    justification: r.justification,
    status: r.status,
    decidedByUserId: r.decidedByUserId,
    decidedAt: r.decidedAt?.toISOString() ?? null,
    decisionNotes: r.decisionNotes,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

function toMembershipDto(m: TeamMembership) {
  return {
    id: m.id,
    seasonId: m.seasonId,
    teamId: m.teamId,
    playerId: m.playerId,
    fixtureId: m.fixtureId,
    type: m.type,
    status: m.status,
    effectiveFrom: m.effectiveFrom.toISOString(),
    effectiveTo: m.effectiveTo?.toISOString() ?? null,
    approvedByUserId: m.approvedByUserId,
    createdAt: m.createdAt.toISOString(),
    updatedAt: m.updatedAt.toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Shared schema fragments
// ---------------------------------------------------------------------------

const rosterChangeSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    seasonId: { type: "string" },
    teamId: { type: "string" },
    playerId: { type: "string" },
    actionType: { type: "string" },
    requestedByUserId: { type: "string" },
    justification: { type: ["string", "null"] },
    effectiveFrom: { type: "string" },
    status: { type: "string" },
    decidedByUserId: { type: ["string", "null"] },
    decidedAt: { type: ["string", "null"] },
    decisionNotes: { type: ["string", "null"] },
    createdAt: { type: "string" },
    updatedAt: { type: "string" },
  },
} as const;

const guestRequestSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    seasonId: { type: "string" },
    fixtureId: { type: "string" },
    teamId: { type: "string" },
    playerId: { type: "string" },
    requestedByUserId: { type: "string" },
    justification: { type: ["string", "null"] },
    status: { type: "string" },
    decidedByUserId: { type: ["string", "null"] },
    decidedAt: { type: ["string", "null"] },
    decisionNotes: { type: ["string", "null"] },
    createdAt: { type: "string" },
    updatedAt: { type: "string" },
  },
} as const;

const membershipSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    seasonId: { type: "string" },
    teamId: { type: "string" },
    playerId: { type: "string" },
    fixtureId: { type: ["string", "null"] },
    type: { type: "string" },
    status: { type: "string" },
    effectiveFrom: { type: "string" },
    effectiveTo: { type: ["string", "null"] },
    approvedByUserId: { type: ["string", "null"] },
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

export async function rosterRoutes(fastify: FastifyInstance): Promise<void> {
  const seasonRepo = new PrismaSeasonRepository(db);
  const teamRepo = new PrismaTeamRepository(db);
  const playerRepo = new PrismaPlayerRepository(db);
  const userRepo = new PrismaUserRepository(db);
  const fixtureRepo = new PrismaFixtureRepository(db);
  const membershipRepo = new PrismaMembershipRepository(db);
  const rosterChangeRepo = new PrismaRosterChangeRepository(db);
  const guestRequestRepo = new PrismaGuestRequestRepository(db);

  // -------------------------------------------------------------------------
  // Roster change requests
  // -------------------------------------------------------------------------

  // POST /roster/change-requests — propose ADD_REGULAR or REMOVE_REGULAR
  fastify.post("/roster/change-requests", {
    preHandler: [fastify.authenticate, requireTeamPresidentOrDelegate((r) => (r.body as { teamId?: string }).teamId)],
    schema: {
      tags: ["roster"],
      summary: "Propose roster change",
      body: {
        type: "object",
        required: ["seasonId", "teamId", "playerId", "actionType", "requestedByUserId", "effectiveFrom"],
        properties: {
          seasonId: { type: "string" },
          teamId: { type: "string" },
          playerId: { type: "string" },
          actionType: { type: "string", enum: ["ADD_REGULAR", "REMOVE_REGULAR"] },
          requestedByUserId: { type: "string" },
          justification: { type: "string" },
          effectiveFrom: { type: "string", format: "date-time" },
        },
      },
      response: {
        201: { description: "Roster change request created", ...rosterChangeSchema },
        400: { description: "Validation error", ...errorSchema },
        404: { description: "Not found", ...errorSchema },
        409: { description: "Conflict", ...errorSchema },
      },
    },
  }, async (request, reply) => {
    const parseResult = ProposeRosterChangeSchema.safeParse(request.body);
    if (!parseResult.success) throw parseResult.error;

    const result = await proposeRosterChange(
      teamRepo,
      seasonRepo,
      playerRepo,
      userRepo,
      membershipRepo,
      rosterChangeRepo,
      parseResult.data
    );
    return reply.status(201).send(toRosterChangeDto(result));
  });

  // POST /roster/change-requests/:id/decision — approve or reject
  fastify.post<{ Params: { id: string } }>(
    "/roster/change-requests/:id/decision",
    {
      preHandler: [fastify.authenticate, requireAdmin()],
      schema: {
        tags: ["roster"],
        summary: "Decide on roster change request",
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" },
          },
        },
        body: {
          type: "object",
          required: ["decision", "decidedByUserId"],
          properties: {
            decision: { type: "string", enum: ["APPROVED", "REJECTED"] },
            decidedByUserId: { type: "string" },
            decisionNotes: { type: "string" },
          },
        },
        response: {
          200: { description: "Decision recorded", ...rosterChangeSchema },
          400: { description: "Validation error", ...errorSchema },
          404: { description: "Request not found", ...errorSchema },
          409: { description: "Conflict", ...errorSchema },
        },
      },
    },
    async (request, reply) => {
      const parseResult = RosterChangeDecisionSchema.safeParse(request.body);
      if (!parseResult.success) throw parseResult.error;

      const result = await approveRosterChange(
        rosterChangeRepo,
        membershipRepo,
        userRepo,
        { requestId: request.params.id, ...parseResult.data }
      );
      return reply.status(200).send(toRosterChangeDto(result));
    }
  );

  // GET /roster/change-requests?teamId=&seasonId= — list change requests for a team
  fastify.get<{ Querystring: { teamId?: string; seasonId?: string } }>(
    "/roster/change-requests",
    {
      schema: {
        tags: ["roster"],
        summary: "List roster change requests",
        querystring: {
          type: "object",
          properties: {
            teamId: { type: "string" },
            seasonId: { type: "string" },
          },
        },
        response: {
          200: {
            description: "List of roster change requests",
            type: "array",
            items: rosterChangeSchema,
          },
        },
      },
    },
    async (request) => {
      const { teamId, seasonId } = request.query;
      if (!teamId || !seasonId) return [];
      const results = await rosterChangeRepo.findAllByTeamAndSeason(teamId, seasonId);
      return results.map(toRosterChangeDto);
    }
  );

  // GET /roster/change-requests/:id
  fastify.get<{ Params: { id: string } }>(
    "/roster/change-requests/:id",
    {
      schema: {
        tags: ["roster"],
        summary: "Get roster change request",
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" },
          },
        },
        response: {
          200: { description: "Roster change request", ...rosterChangeSchema },
          404: { description: "Not found", ...errorSchema },
        },
      },
    },
    async (request) => {
      const result = await rosterChangeRepo.findById(request.params.id);
      if (result === null) throw new RosterChangeRequestNotFoundError(request.params.id);
      return toRosterChangeDto(result);
    }
  );

  // -------------------------------------------------------------------------
  // Guest requests
  // -------------------------------------------------------------------------

  // POST /roster/guest-requests — request a guest player for a fixture
  fastify.post("/roster/guest-requests", {
    preHandler: [fastify.authenticate, requireTeamPresidentOrDelegate((r) => (r.body as { teamId?: string }).teamId)],
    schema: {
      tags: ["roster"],
      summary: "Request guest player",
      body: {
        type: "object",
        required: ["fixtureId", "teamId", "playerId", "requestedByUserId"],
        properties: {
          fixtureId: { type: "string" },
          teamId: { type: "string" },
          playerId: { type: "string" },
          requestedByUserId: { type: "string" },
          justification: { type: "string" },
        },
      },
      response: {
        201: { description: "Guest request created", ...guestRequestSchema },
        400: { description: "Validation error", ...errorSchema },
        404: { description: "Not found", ...errorSchema },
        409: { description: "Conflict", ...errorSchema },
      },
    },
  }, async (request, reply) => {
    const parseResult = RequestGuestPlayerSchema.safeParse(request.body);
    if (!parseResult.success) throw parseResult.error;

    const result = await requestGuestPlayer(
      fixtureRepo,
      playerRepo,
      userRepo,
      membershipRepo,
      guestRequestRepo,
      parseResult.data
    );
    return reply.status(201).send(toGuestRequestDto(result));
  });

  // POST /roster/guest-requests/:id/decision — approve or reject
  fastify.post<{ Params: { id: string } }>(
    "/roster/guest-requests/:id/decision",
    {
      preHandler: [fastify.authenticate, requireAdmin()],
      schema: {
        tags: ["roster"],
        summary: "Decide on guest player request",
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" },
          },
        },
        body: {
          type: "object",
          required: ["decision", "decidedByUserId"],
          properties: {
            decision: { type: "string", enum: ["APPROVED", "REJECTED"] },
            decidedByUserId: { type: "string" },
            decisionNotes: { type: "string" },
          },
        },
        response: {
          200: { description: "Decision recorded", ...guestRequestSchema },
          400: { description: "Validation error", ...errorSchema },
          404: { description: "Request not found", ...errorSchema },
          409: { description: "Conflict", ...errorSchema },
        },
      },
    },
    async (request, reply) => {
      const parseResult = GuestDecisionSchema.safeParse(request.body);
      if (!parseResult.success) throw parseResult.error;

      const result = await approveGuestPlayer(
        guestRequestRepo,
        membershipRepo,
        fixtureRepo,
        userRepo,
        { requestId: request.params.id, ...parseResult.data }
      );
      return reply.status(200).send(toGuestRequestDto(result));
    }
  );

  // GET /roster/guest-requests?fixtureId= — list guest requests for a fixture
  fastify.get<{ Querystring: { fixtureId?: string } }>(
    "/roster/guest-requests",
    {
      schema: {
        tags: ["roster"],
        summary: "List guest player requests",
        querystring: {
          type: "object",
          properties: {
            fixtureId: { type: "string" },
          },
        },
        response: {
          200: {
            description: "List of guest requests",
            type: "array",
            items: guestRequestSchema,
          },
        },
      },
    },
    async (request) => {
      const { fixtureId } = request.query;
      if (!fixtureId) return [];
      const results = await guestRequestRepo.findAllByFixture(fixtureId);
      return results.map(toGuestRequestDto);
    }
  );

  // GET /roster/guest-requests/:id
  fastify.get<{ Params: { id: string } }>(
    "/roster/guest-requests/:id",
    {
      schema: {
        tags: ["roster"],
        summary: "Get guest player request",
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" },
          },
        },
        response: {
          200: { description: "Guest request", ...guestRequestSchema },
          404: { description: "Not found", ...errorSchema },
        },
      },
    },
    async (request) => {
      const result = await guestRequestRepo.findById(request.params.id);
      if (result === null) throw new GuestRequestNotFoundError(request.params.id);
      return toGuestRequestDto(result);
    }
  );

  // -------------------------------------------------------------------------
  // Memberships (read-only — written through approval flows)
  // -------------------------------------------------------------------------

  // GET /roster/memberships?teamId=&seasonId= — active roster for a team
  fastify.get<{ Querystring: { teamId?: string; seasonId?: string } }>(
    "/roster/memberships",
    {
      schema: {
        tags: ["roster"],
        summary: "List team memberships",
        querystring: {
          type: "object",
          properties: {
            teamId: { type: "string" },
            seasonId: { type: "string" },
          },
        },
        response: {
          200: {
            description: "List of active memberships",
            type: "array",
            items: membershipSchema,
          },
        },
      },
    },
    async (request) => {
      const { teamId, seasonId } = request.query;
      if (!teamId || !seasonId) return [];
      const results = await membershipRepo.findAllActiveByTeamAndSeason(teamId, seasonId);
      return results.map(toMembershipDto);
    }
  );
}
