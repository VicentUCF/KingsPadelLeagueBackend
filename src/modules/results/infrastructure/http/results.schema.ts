import { z } from "zod";

export const RegisterPairMatchResultSchema = z.object({
  fixtureId: z.string().min(1),
  pairType: z.enum(["PAIR_ONE", "PAIR_TWO"]),
  homeSetsWon: z.number().int().min(0).max(3),
  awaySetsWon: z.number().int().min(0).max(3),
  homeGamesWon: z.number().int().min(0),
  awayGamesWon: z.number().int().min(0),
  registeredByUserId: z.string().min(1),
});

export const CloseFixtureSchema = z.object({
  closedByUserId: z.string().min(1),
});

export const ApplySanctionSchema = z.object({
  seasonId: z.string().min(1),
  teamId: z.string().min(1),
  fixtureId: z.string().min(1).optional(),
  matchdayId: z.string().min(1).optional(),
  type: z.enum(["LATE_LINEUP", "ADMIN_DECISION"]),
  pointsDelta: z.number().int(),
  reason: z.string().min(1).max(500),
  dedupeKey: z.string().min(1).max(200),
  appliedByUserId: z.string().min(1),
});
