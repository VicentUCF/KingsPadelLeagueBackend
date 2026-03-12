import { z } from "zod";

const PairInputSchema = z
  .object({
    pairType: z.enum(["PAIR_ONE", "PAIR_TWO"]),
    playerOneId: z.string().min(1),
    playerTwoId: z.string().min(1),
  })
  .refine((p) => p.playerOneId !== p.playerTwoId, {
    message: "playerOneId and playerTwoId must be different",
    path: ["playerTwoId"],
  });

export const SubmitLineupSchema = z.object({
  fixtureId: z.string().min(1),
  teamId: z.string().min(1),
  submittedByUserId: z.string().min(1),
  pairs: z.array(PairInputSchema).length(2),
});

export const LockLineupSchema = z.object({
  lockedByUserId: z.string().min(1),
});

export const PublishLineupSchema = z.object({
  publishedByUserId: z.string().min(1),
});

export const ForceLineupChangeSchema = z.object({
  adminUserId: z.string().min(1),
  overrideReason: z.string().min(1).max(1000),
  pairs: z.array(PairInputSchema).length(2),
});

export type SubmitLineupBody = z.infer<typeof SubmitLineupSchema>;
export type LockLineupBody = z.infer<typeof LockLineupSchema>;
export type PublishLineupBody = z.infer<typeof PublishLineupSchema>;
export type ForceLineupChangeBody = z.infer<typeof ForceLineupChangeSchema>;
