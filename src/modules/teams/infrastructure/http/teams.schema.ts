import { z } from "zod";

export const CreateTeamSchema = z.object({
  seasonId: z.string().min(1),
  name: z.string().min(1).max(100),
  slug: z
    .string()
    .min(1)
    .max(100)
    .regex(/^[a-z0-9-]+$/, {
      message: "slug must contain only lowercase letters, numbers, and hyphens",
    }),
  shortName: z.string().min(1).max(20),
  description: z.string().max(500).optional(),
  logoUrl: z.string().url().optional(),
  primaryColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, { message: "must be a valid hex color (#rrggbb)" })
    .optional(),
  secondaryColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, { message: "must be a valid hex color (#rrggbb)" })
    .optional(),
});

export const AssignTeamRoleSchema = z
  .object({
    userId: z.string().min(1),
    role: z.enum(["PRESIDENT", "DELEGATE"]),
    effectiveFrom: z.coerce.date(),
    effectiveTo: z.coerce.date().optional(),
  })
  .refine(
    (d) => d.effectiveTo === undefined || d.effectiveFrom < d.effectiveTo,
    { message: "effectiveFrom must be before effectiveTo", path: ["effectiveTo"] }
  );

export type CreateTeamBody = z.infer<typeof CreateTeamSchema>;
export type AssignTeamRoleBody = z.infer<typeof AssignTeamRoleSchema>;
