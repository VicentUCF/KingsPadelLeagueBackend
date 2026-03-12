import type { FastifyInstance, FastifyRequest, FastifyReply } from "fastify";
import { env } from "../config/env";
import type { User } from "../../modules/users/domain/user";
import { PrismaUserRepository } from "../../modules/users/infrastructure/repositories/userRepository";
import { upsertUserFromSupabase } from "../../modules/users/application/use-cases/upsertUserFromSupabase";
import { db } from "../db/prisma";

// ---------------------------------------------------------------------------
// Extend Fastify type declarations
// ---------------------------------------------------------------------------

declare module "fastify" {
  interface FastifyRequest {
    /** Resolved local User after authentication. Set by `authenticate` preHandler. */
    currentUser: User;
  }

  interface FastifyInstance {
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: {
      sub: string;
      email: string;
      user_metadata?: { full_name?: string; display_name?: string };
    };
    user: {
      sub: string;
      email: string;
      user_metadata?: { full_name?: string; display_name?: string };
    };
  }
}

// ---------------------------------------------------------------------------
// Registration helper — call once on the root FastifyInstance in buildApp()
// ---------------------------------------------------------------------------

export async function registerAuth(fastify: FastifyInstance): Promise<void> {
  const { default: jwt } = await import("@fastify/jwt");

  await fastify.register(jwt, {
    secret: env.SUPABASE_JWT_SECRET,
  });

  const userRepo = new PrismaUserRepository(db);

  /**
   * Prehandler: validates Supabase JWT and resolves (or provisions) the local User.
   * Usage: `{ preHandler: [fastify.authenticate] }`
   */
  fastify.decorate(
    "authenticate",
    async function (request: FastifyRequest, reply: FastifyReply) {
      try {
        await request.jwtVerify();
      } catch {
        return reply.status(401).send({
          error: { code: "UNAUTHORIZED", message: "Invalid or missing token" },
        });
      }

      const payload = request.user;
      const user = await upsertUserFromSupabase(userRepo, { payload });
      request.currentUser = user;
    }
  );
}
