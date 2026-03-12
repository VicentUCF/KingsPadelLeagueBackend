import type { FastifyInstance } from "fastify";
import { db } from "../../../../shared/db/prisma";
import { PrismaUserRepository } from "../repositories/userRepository";
import { getUserProfile } from "../../application/use-cases/getUserProfile";
import { assignGlobalRole } from "../../application/use-cases/assignGlobalRole";
import { deactivateUser } from "../../application/use-cases/deactivateUser";
import { AssignGlobalRoleSchema, DeactivateUserSchema } from "./users.schema";
import type { User } from "../../domain/user";
import { requireAdmin } from "../../../../shared/plugins/guards";

// ---------------------------------------------------------------------------
// Response DTO
// ---------------------------------------------------------------------------

function userToDto(u: User) {
  return {
    id: u.id,
    email: u.email,
    username: u.username,
    displayName: u.displayName,
    isActive: u.isActive,
    globalRoles: u.globalRoles,
    createdAt: u.createdAt.toISOString(),
    updatedAt: u.updatedAt.toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Shared schema fragments
// ---------------------------------------------------------------------------

const userSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    email: { type: "string" },
    username: { type: ["string", "null"] },
    displayName: { type: ["string", "null"] },
    isActive: { type: "boolean" },
    globalRoles: { type: "array", items: { type: "string" } },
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

export async function usersRoutes(fastify: FastifyInstance): Promise<void> {
  const userRepo = new PrismaUserRepository(db);

  // GET /users/me — current authenticated user profile
  // The `authenticate` preHandler resolves + upserts the Supabase user automatically
  fastify.get(
    "/users/me",
    {
      preHandler: [fastify.authenticate],
      schema: {
        tags: ["users"],
        summary: "Get current user profile",
        security: [{ bearerAuth: [] }],
        response: {
          200: { description: "Current user", ...userSchema },
          401: { description: "Unauthorized", ...errorSchema },
        },
      },
    },
    async (request) => {
      return userToDto(request.currentUser);
    }
  );

  // GET /users/:id — fetch any user by id (admin)
  fastify.get<{ Params: { id: string } }>(
    "/users/:id",
    {
      preHandler: [fastify.authenticate, requireAdmin()],
      schema: {
        tags: ["users"],
        summary: "Get user by ID",
        security: [{ bearerAuth: [] }],
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" },
          },
        },
        response: {
          200: { description: "User", ...userSchema },
          401: { description: "Unauthorized", ...errorSchema },
          404: { description: "User not found", ...errorSchema },
        },
      },
    },
    async (request, reply) => {
      const user = await getUserProfile(userRepo, { userId: request.params.id });
      return reply.send(userToDto(user));
    }
  );

  // POST /users/:id/roles — assign a global role (admin)
  fastify.post<{ Params: { id: string } }>(
    "/users/:id/roles",
    {
      preHandler: [fastify.authenticate, requireAdmin()],
      schema: {
        tags: ["users"],
        summary: "Assign global role to user",
        security: [{ bearerAuth: [] }],
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" },
          },
        },
        body: {
          type: "object",
          required: ["role", "assignedByUserId"],
          properties: {
            role: { type: "string" },
            assignedByUserId: { type: "string" },
          },
        },
        response: {
          201: { description: "Role assigned", ...userSchema },
          400: { description: "Validation error", ...errorSchema },
          401: { description: "Unauthorized", ...errorSchema },
          404: { description: "User not found", ...errorSchema },
        },
      },
    },
    async (request, reply) => {
      const parse = AssignGlobalRoleSchema.safeParse(request.body);
      if (!parse.success) throw parse.error;

      const user = await assignGlobalRole(userRepo, {
        targetUserId: request.params.id,
        role: parse.data.role,
        assignedByUserId: parse.data.assignedByUserId,
      });
      return reply.status(201).send(userToDto(user));
    }
  );

  // PATCH /users/:id/deactivate — deactivate a user (admin)
  fastify.patch<{ Params: { id: string } }>(
    "/users/:id/deactivate",
    {
      preHandler: [fastify.authenticate, requireAdmin()],
      schema: {
        tags: ["users"],
        summary: "Deactivate user",
        security: [{ bearerAuth: [] }],
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" },
          },
        },
        body: {
          type: "object",
          required: ["deactivatedByUserId"],
          properties: {
            deactivatedByUserId: { type: "string" },
          },
        },
        response: {
          200: { description: "User deactivated", ...userSchema },
          400: { description: "Validation error", ...errorSchema },
          401: { description: "Unauthorized", ...errorSchema },
          404: { description: "User not found", ...errorSchema },
        },
      },
    },
    async (request, reply) => {
      const parse = DeactivateUserSchema.safeParse(request.body);
      if (!parse.success) throw parse.error;

      const user = await deactivateUser(userRepo, {
        targetUserId: request.params.id,
        deactivatedByUserId: parse.data.deactivatedByUserId,
      });
      return reply.send(userToDto(user));
    }
  );
}
