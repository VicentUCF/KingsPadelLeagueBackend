import { z } from "zod";

export const ProposeRosterChangeSchema = z.object({
  teamId: z.string().min(1),
  playerId: z.string().min(1),
  actionType: z.enum(["ADD_REGULAR", "REMOVE_REGULAR"]),
  requestedByUserId: z.string().min(1),
  justification: z.string().min(1).max(1000),
  effectiveFrom: z.coerce.date(),
});

export const RosterChangeDecisionSchema = z.object({
  decidedByUserId: z.string().min(1),
  approved: z.boolean(),
  decisionNotes: z.string().max(1000).optional(),
});

export const RequestGuestPlayerSchema = z.object({
  fixtureId: z.string().min(1),
  teamId: z.string().min(1),
  playerId: z.string().min(1),
  requestedByUserId: z.string().min(1),
  justification: z.string().min(1).max(1000),
});

export const GuestDecisionSchema = z.object({
  decidedByUserId: z.string().min(1),
  approved: z.boolean(),
  decisionNotes: z.string().max(1000).optional(),
});

export type ProposeRosterChangeBody = z.infer<typeof ProposeRosterChangeSchema>;
export type RosterChangeDecisionBody = z.infer<typeof RosterChangeDecisionSchema>;
export type RequestGuestPlayerBody = z.infer<typeof RequestGuestPlayerSchema>;
export type GuestDecisionBody = z.infer<typeof GuestDecisionSchema>;
