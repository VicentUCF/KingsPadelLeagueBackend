import type { FastifyRequest, FastifyReply } from "fastify";
import { db } from "../db/prisma";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type PreHandler = (request: FastifyRequest, reply: FastifyReply) => Promise<void>;

const FORBIDDEN = (reply: FastifyReply, message: string) =>
  reply.status(403).send({ error: { code: "FORBIDDEN", message } });

// ---------------------------------------------------------------------------
// requireAdmin
// ---------------------------------------------------------------------------

/**
 * Requires the authenticated user to have the ADMIN global role.
 * Must run AFTER `fastify.authenticate`.
 *
 * Usage:
 *   preHandler: [fastify.authenticate, requireAdmin()]
 */
export function requireAdmin(): PreHandler {
  return async (request, reply) => {
    if (!request.currentUser.globalRoles.includes("ADMIN")) {
      return FORBIDDEN(reply, "Admin role required");
    }
  };
}

// ---------------------------------------------------------------------------
// requireTeamRole
// ---------------------------------------------------------------------------

/**
 * Requires the authenticated user to have one of the given TeamRoles for a
 * specific team, OR to be an ADMIN (admins bypass all team role checks).
 *
 * Must run AFTER `fastify.authenticate`.
 *
 * @param roles  One or more TeamRole values accepted (e.g. ["PRESIDENT"])
 * @param getTeamId  Extracts the team ID from the request
 *
 * Usage:
 *   preHandler: [fastify.authenticate, requireTeamRole(["PRESIDENT"], r => r.body.teamId)]
 */
export function requireTeamRole(
  roles: Array<"PRESIDENT" | "DELEGATE">,
  getTeamId: (request: FastifyRequest) => string | undefined
): PreHandler {
  return async (request, reply) => {
    // Admins bypass team role checks
    if (request.currentUser.globalRoles.includes("ADMIN")) return;

    const teamId = getTeamId(request);
    if (!teamId) {
      return FORBIDDEN(reply, "Team ID required to check authorization");
    }

    const now = new Date();
    const assignment = await db.teamRoleAssignment.findFirst({
      where: {
        teamId,
        userId: request.currentUser.id,
        role: { in: roles },
        effectiveFrom: { lte: now },
        OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
      },
    });

    if (!assignment) {
      return FORBIDDEN(
        reply,
        `One of the following team roles is required: ${roles.join(", ")}`
      );
    }
  };
}

// ---------------------------------------------------------------------------
// Convenience shortcuts
// ---------------------------------------------------------------------------

/**
 * Requires PRESIDENT or DELEGATE team role (or ADMIN).
 */
export function requireTeamPresidentOrDelegate(
  getTeamId: (request: FastifyRequest) => string | undefined
): PreHandler {
  return requireTeamRole(["PRESIDENT", "DELEGATE"], getTeamId);
}

/**
 * Requires PRESIDENT team role (or ADMIN).
 */
export function requireTeamPresident(
  getTeamId: (request: FastifyRequest) => string | undefined
): PreHandler {
  return requireTeamRole(["PRESIDENT"], getTeamId);
}
