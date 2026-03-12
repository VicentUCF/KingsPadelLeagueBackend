import { z } from "zod";

export const CreatePlayerSchema = z.object({
  userId: z.string().min(1).optional(),
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  nickName: z.string().min(1).max(50).optional(),
  fullName: z.string().min(1).max(200).optional(),
  profileImageUrl: z.string().url().optional(),
  birthDate: z.coerce.date().optional(),
  dominantSide: z.enum(["DERECHA", "REVES", "AMBAS"]).optional(),
  bio: z.string().max(1000).optional(),
});

export type CreatePlayerBody = z.infer<typeof CreatePlayerSchema>;
