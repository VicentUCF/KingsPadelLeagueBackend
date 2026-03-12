import type { FastifyInstance } from "fastify";
import { db } from "../../../../shared/db/prisma";
import type { Player } from "../../domain/player";
import { PlayerNotFoundError } from "../../domain/errors/playerErrors";
import { PrismaPlayerRepository } from "../repositories/playerRepository";
import { PrismaUserRepository } from "../../../users/infrastructure/repositories/userRepository";
import { createPlayer } from "../../application/use-cases/createPlayer";
import { CreatePlayerSchema } from "./players.schema";
import { requireAdmin } from "../../../../shared/plugins/guards";

// ---------------------------------------------------------------------------
// Response DTO
// ---------------------------------------------------------------------------

type PlayerResponseDto = {
  id: string;
  userId: string | null;
  firstName: string;
  lastName: string;
  nickName: string | null;
  fullName: string | null;
  profileImageUrl: string | null;
  birthDate: string | null;
  dominantSide: string | null;
  bio: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

function toPlayerDto(player: Player): PlayerResponseDto {
  return {
    id: player.id,
    userId: player.userId,
    firstName: player.firstName,
    lastName: player.lastName,
    nickName: player.nickName,
    fullName: player.fullName,
    profileImageUrl: player.profileImageUrl,
    birthDate: player.birthDate?.toISOString() ?? null,
    dominantSide: player.dominantSide,
    bio: player.bio,
    isActive: player.isActive,
    createdAt: player.createdAt.toISOString(),
    updatedAt: player.updatedAt.toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Shared schema fragments
// ---------------------------------------------------------------------------

const playerSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    userId: { type: ["string", "null"] },
    firstName: { type: "string" },
    lastName: { type: "string" },
    nickName: { type: ["string", "null"] },
    fullName: { type: ["string", "null"] },
    profileImageUrl: { type: ["string", "null"] },
    birthDate: { type: ["string", "null"] },
    dominantSide: { type: ["string", "null"] },
    bio: { type: ["string", "null"] },
    isActive: { type: "boolean" },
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

export async function playersRoutes(fastify: FastifyInstance): Promise<void> {
  const playerRepo = new PrismaPlayerRepository(db);
  const userRepo = new PrismaUserRepository(db);

  // POST /players — create a new player profile
  fastify.post("/players", {
    preHandler: [fastify.authenticate, requireAdmin()],
    schema: {
      tags: ["players"],
      summary: "Create player",
      body: {
        type: "object",
        required: ["firstName", "lastName"],
        properties: {
          userId: { type: "string" },
          firstName: { type: "string" },
          lastName: { type: "string" },
          nickName: { type: "string" },
          dominantSide: { type: "string", enum: ["DERECHA", "REVES", "AMBAS"] },
          nationality: { type: "string" },
        },
      },
      response: {
        201: { description: "Player created", ...playerSchema },
        400: { description: "Validation error", ...errorSchema },
        404: { description: "User not found", ...errorSchema },
      },
    },
  }, async (request, reply) => {
    const parseResult = CreatePlayerSchema.safeParse(request.body);
    if (!parseResult.success) throw parseResult.error;

    const player = await createPlayer(playerRepo, userRepo, parseResult.data);
    return reply.status(201).send(toPlayerDto(player));
  });

  // GET /players — list all active players
  fastify.get("/players", {
    schema: {
      tags: ["players"],
      summary: "List players",
      querystring: {
        type: "object",
        properties: {
          seasonId: { type: "string" },
          teamId: { type: "string" },
        },
      },
      response: {
        200: {
          description: "List of players",
          type: "array",
          items: playerSchema,
        },
      },
    },
  }, async () => {
    const players = await playerRepo.findAll();
    return players.map(toPlayerDto);
  });

  // GET /players/:id — get a single player by id
  fastify.get<{ Params: { id: string } }>(
    "/players/:id",
    {
      schema: {
        tags: ["players"],
        summary: "Get player",
        params: {
          type: "object",
          required: ["id"],
          properties: {
            id: { type: "string" },
          },
        },
        response: {
          200: { description: "Player", ...playerSchema },
          404: { description: "Player not found", ...errorSchema },
        },
      },
    },
    async (request) => {
      const player = await playerRepo.findById(request.params.id);
      if (player === null) throw new PlayerNotFoundError(request.params.id);
      return toPlayerDto(player);
    }
  );
}
