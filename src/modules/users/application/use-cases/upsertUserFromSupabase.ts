import type { IUserRepository } from "../../infrastructure/repositories/userRepository";
import type { User } from "../../domain/user";

export type SupabaseJwtPayload = {
  sub: string;     // Supabase user UUID (used externally by Supabase, not stored as our ID)
  email: string;
  user_metadata?: { full_name?: string; display_name?: string };
};

export type UpsertUserFromSupabaseInput = {
  payload: SupabaseJwtPayload;
};

/**
 * Called on every authenticated request.
 * Ensures the Supabase Auth user has a corresponding local User record.
 * Safe to call repeatedly — it is idempotent.
 */
export async function upsertUserFromSupabase(
  userRepo: IUserRepository,
  input: UpsertUserFromSupabaseInput
): Promise<User> {
  const { payload } = input;

  const displayName =
    payload.user_metadata?.full_name ??
    payload.user_metadata?.display_name ??
    payload.email.split("@")[0]!;

  return userRepo.upsertByEmail({
    email: payload.email,
    displayName,
  });
}
