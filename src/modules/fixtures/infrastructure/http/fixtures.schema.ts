import { z } from "zod";

export const CreateFixtureSchema = z.object({
  matchdayId: z.string().min(1),
  homeTeamId: z.string().min(1),
  awayTeamId: z.string().min(1),
  scheduledAt: z.coerce.date(),
});

export type CreateFixtureBody = z.infer<typeof CreateFixtureSchema>;
