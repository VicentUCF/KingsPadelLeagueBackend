import { z } from "zod";

export const CreateSeasonSchema = z
  .object({
    name: z.string().min(1).max(100),
    slug: z
      .string()
      .min(1)
      .max(100)
      .regex(/^[a-z0-9-]+$/, {
        message: "slug must contain only lowercase letters, numbers, and hyphens",
      }),
    year: z.number().int().min(2020).max(2100),
    startsAt: z.coerce.date(),
    endsAt: z.coerce.date().optional(),
  })
  .refine((d) => d.endsAt === undefined || d.startsAt < d.endsAt, {
    message: "startsAt must be before endsAt",
    path: ["endsAt"],
  });

export type CreateSeasonBody = z.infer<typeof CreateSeasonSchema>;
