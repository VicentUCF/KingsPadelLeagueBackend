import { z } from "zod";

export const CreateMvpElectionSchema = z
  .object({
    seasonId: z.string().min(1),
    matchdayId: z.string().min(1),
    createdByUserId: z.string().min(1),
    internalVotingOpensAt: z.coerce.date(),
    internalVotingClosesAt: z.coerce.date(),
    publicVotingOpensAt: z.coerce.date(),
    publicVotingClosesAt: z.coerce.date(),
  })
  .refine((d) => d.internalVotingOpensAt < d.internalVotingClosesAt, {
    message: "internalVotingOpensAt must be before internalVotingClosesAt",
    path: ["internalVotingOpensAt"],
  })
  .refine((d) => d.internalVotingClosesAt < d.publicVotingOpensAt, {
    message: "internalVotingClosesAt must be before publicVotingOpensAt",
    path: ["internalVotingClosesAt"],
  })
  .refine((d) => d.publicVotingOpensAt < d.publicVotingClosesAt, {
    message: "publicVotingOpensAt must be before publicVotingClosesAt",
    path: ["publicVotingOpensAt"],
  });

export const AdvanceMvpElectionSchema = z.object({
  advancedByUserId: z.string().min(1),
});

export const NominateMvpSchema = z.object({
  teamId: z.string().min(1),
  playerId: z.string().min(1),
  nominatedByUserId: z.string().min(1),
});

export const VoteInternalMvpSchema = z.object({
  voterUserId: z.string().min(1),
  votedPlayerId: z.string().min(1),
  sourceTeamId: z.string().min(1).optional(),
});

export const VotePublicMvpSchema = z.object({
  voterUserId: z.string().min(1),
  votedPlayerId: z.string().min(1),
});

export const CloseMvpElectionSchema = z.object({
  closedByUserId: z.string().min(1),
});
