import { z } from "zod";

export const CreateMatchdaySchema = z
  .object({
    seasonId: z.string().min(1),
    number: z.number().int().min(1),
    stage: z.enum(["REGULAR", "PLAY_IN", "SEMIFINAL", "FINAL"]),
    name: z.string().min(1).max(100),
    description: z.string().max(500).optional(),
    lineupDeadlineAt: z.coerce.date(),
    lineupsPublishAt: z.coerce.date(),
    scheduledDate: z.coerce.date(),
  })
  .refine((d) => d.lineupDeadlineAt < d.lineupsPublishAt, {
    message: "lineupDeadlineAt must be before lineupsPublishAt",
    path: ["lineupDeadlineAt"],
  })
  .refine((d) => d.lineupsPublishAt <= d.scheduledDate, {
    message: "lineupsPublishAt must not be after scheduledDate",
    path: ["lineupsPublishAt"],
  });

export type CreateMatchdayBody = z.infer<typeof CreateMatchdaySchema>;
