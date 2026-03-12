import { z } from "zod";

export const AssignGlobalRoleSchema = z.object({
  role: z.enum(["ADMIN", "USER"]),
  assignedByUserId: z.string().min(1),
});

export const DeactivateUserSchema = z.object({
  deactivatedByUserId: z.string().min(1),
});
