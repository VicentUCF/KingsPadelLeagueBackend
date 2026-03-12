import type { FastifyInstance } from "fastify";
import { db } from "../../../../shared/db/prisma";
import type { Team, TeamRoleAssignment } from "../../domain/team";
import { TeamNotFoundError } from "../../domain/errors/teamErrors";
import {
  PrismaTeamRepository,
  PrismaTeamRoleRepository,
} from "../repositories/teamRepository";
import { PrismaSeasonRepository } from "../../../seasons/infrastructure/repositories/seasonRepository";
import { PrismaUserRepository } from "../../../users/infrastructure/repositories/userRepository";
import { createTeam } from "../../application/use-cases/createTeam";
import { assignTeamRole } from "../../application/use-cases/assignTeamRole";
import {
  AssignTeamRoleSchema,
  CreateTeamSchema,
} from "./teams.schema";
import { requireAdmin } from "../../../../shared/plugins/guards";

// ---------------------------------------------------------------------------
// Response DTOs
// ---------------------------------------------------------------------------

type TeamResponseDto = {
  id: string;
  seasonId: string;
  name: string;
  slug: string;
  shortName: string;
  description: string | null;
  logoUrl: string | null;
  primaryColor: string | null;
  secondaryColor: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

type TeamRoleAssignmentResponseDto = {
  id: string;
  teamId: string;
  userId: string;
  role: string;
  effectiveFrom: string;
  effectiveTo: string | null;
  createdAt: string;
  updatedAt: string;
};

function toTeamDto(team: Team): TeamResponseDto {
  return {
    id: team.id,
    seasonId: team.seasonId,
    name: team.name,
    slug: team.slug,
    shortName: team.shortName,
    description: team.description,
    logoUrl: team.logoUrl,
    primaryColor: team.primaryColor,
    secondaryColor: team.secondaryColor,
    isActive: team.isActive,
    createdAt: team.createdAt.toISOString(),
    updatedAt: team.updatedAt.toISOString(),
  };
}

function toRoleAssignmentDto(
  assignment: TeamRoleAssignment
): TeamRoleAssignmentResponseDto {
  return {
    id: assignment.id,
    teamId: assignment.teamId,
    userId: assignment.userId,
    role: assignment.role,
    effectiveFrom: assignment.effectiveFrom.toISOString(),
    effectiveTo: assignment.effectiveTo?.toISOString() ?? null,
    createdAt: assignment.createdAt.toISOString(),
    updatedAt: assignment.updatedAt.toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Shared schema fragments
// ---------------------------------------------------------------------------

const teamSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    seasonId: { type: "string" },
    name: { type: "string" },
    slug: { type: "string" },
    shortName: { type: "string" },
    description: { type: ["string", "null"] },
    logoUrl: { type: ["string", "null"] },
    primaryColor: { type: ["string", "null"] },
    secondaryColor: { type: ["string", "null"] },
    isActive: { type: "boolean" },
    createdAt: { type: "string" },
    updatedAt: { type: "string" },
  },
} as const;

const roleAssignmentSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    teamId: { type: "string" },
    userId: { type: "string" },
    role: { type: "string" },
    effectiveFrom: { type: "string" },
    effectiveTo: { type: ["string", "null"] },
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

export async function teamsRoutes(fastify: FastifyInstance): Promise<void> {
  const seasonRepo = new PrismaSeasonRepository(db);
  const teamRepo = new PrismaTeamRepository(db);
  const teamRoleRepo = new PrismaTeamRoleRepository(db);
  const userRepo = new PrismaUserRepository(db);

  // POST /teams — create a new team
  fastify.post("/teams", {
    preHandler: [fastify.authenticate, requireAdmin()],
    schema: {
      tags: ["teams"],
      summary: "Create team",
      body: {
        type: "object",
        required: ["seasonId", "name", "slug", "shortName"],
        properties: {
          seasonId: { type: "string" },
          name: { type: "string" },
          slug: { type: "string" },
          shortName: { type: "string" },
          description: { type: "string" },
          logoUrl: { type: "string" },
          primaryColor: { type: "string" },
          secondaryColor: { type: "string" },
        },
      },
      response: {
        201: { description: "Team created", ...teamSchema },
        400: { description: "Validation error", ...errorSchema },
        404: { description: "Season not found", ...errorSchema },
        409: { description: "Conflict", ...errorSchema },
      },
    },
  }, async (request, reply) => {
    const parseResult = CreateTeamSchema.safeParse(request.body);
    if (!parseResult.success) throw parseResult.error;

    const team = await createTeam(seasonRepo, teamRepo, parseResult.data);
    return reply.status(201).send(toTeamDto(team));
  });

  // POST /teams/:id/role-assignments — assign a role to a user in a team
  fastify.post<{ Params: { id: string } }>(
    "/teams/:id/role-assignments",
    {
      preHandler: [fastify.authenticate, requireAdmin()],
      schema: {
        tags: ["teams"],
        summary: "Assign team role",
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" },
          },
        },
        body: {
          type: "object",
          required: ["userId", "role"],
          properties: {
            userId: { type: "string" },
            role: { type: "string" },
            effectiveFrom: { type: "string", format: "date-time" },
            effectiveTo: { type: "string", format: "date-time" },
          },
        },
        response: {
          201: { description: "Role assigned", ...roleAssignmentSchema },
          400: { description: "Validation error", ...errorSchema },
          404: { description: "Team or user not found", ...errorSchema },
        },
      },
    },
    async (request, reply) => {
      const parseResult = AssignTeamRoleSchema.safeParse(request.body);
      if (!parseResult.success) throw parseResult.error;

      const assignment = await assignTeamRole(
        teamRepo,
        teamRoleRepo,
        userRepo,
        { teamId: request.params.id, ...parseResult.data }
      );
      return reply.status(201).send(toRoleAssignmentDto(assignment));
    }
  );

  // GET /teams?seasonId=... — list teams, optionally filtered by season
  fastify.get<{ Querystring: { seasonId?: string } }>(
    "/teams",
    {
      schema: {
        tags: ["teams"],
        summary: "List teams",
        querystring: {
          type: "object",
          properties: {
            seasonId: { type: "string" },
          },
        },
        response: {
          200: {
            description: "List of teams",
            type: "array",
            items: teamSchema,
          },
        },
      },
    },
    async (request) => {
      const { seasonId } = request.query;
      const teams =
        seasonId !== undefined && seasonId !== ""
          ? await teamRepo.findAllBySeason(seasonId)
          : await teamRepo.findAll();
      return teams.map(toTeamDto);
    }
  );

  // GET /teams/:id — get a single team by id
  fastify.get<{ Params: { id: string } }>(
    "/teams/:id",
    {
      schema: {
        tags: ["teams"],
        summary: "Get team",
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" },
          },
        },
        response: {
          200: { description: "Team", ...teamSchema },
          404: { description: "Team not found", ...errorSchema },
        },
      },
    },
    async (request) => {
      const team = await teamRepo.findById(request.params.id);
      if (team === null) throw new TeamNotFoundError(request.params.id);
      return toTeamDto(team);
    }
  );

  // GET /teams/:id/role-assignments — list all role assignments for a team
  fastify.get<{ Params: { id: string } }>(
    "/teams/:id/role-assignments",
    {
      schema: {
        tags: ["teams"],
        summary: "List team role assignments",
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" },
          },
        },
        response: {
          200: {
            description: "List of role assignments",
            type: "array",
            items: roleAssignmentSchema,
          },
          404: { description: "Team not found", ...errorSchema },
        },
      },
    },
    async (request) => {
      const team = await teamRepo.findById(request.params.id);
      if (team === null) throw new TeamNotFoundError(request.params.id);

      const assignments = await teamRoleRepo.findAllForTeam(request.params.id);
      return assignments.map(toRoleAssignmentDto);
    }
  );
}
