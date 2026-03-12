import { describe, it, expect, vi, beforeEach } from "vitest";
import type { MockedFunction } from "vitest";
import { upsertUserFromSupabase, type SupabaseJwtPayload } from "../upsertUserFromSupabase";
import type { IUserRepository } from "../../../infrastructure/repositories/userRepository";
import type { User } from "../../../domain/user";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const NOW = new Date();

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: "user-1", email: "john@example.com", username: "john",
    displayName: "John Doe", isActive: true, globalRoles: [],
    createdAt: NOW, updatedAt: NOW,
    ...overrides,
  };
}

function makePayload(overrides: Partial<SupabaseJwtPayload> = {}): SupabaseJwtPayload {
  return {
    sub: "supabase-uuid-123",
    email: "john@example.com",
    user_metadata: { full_name: "John Doe" },
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

const userRepo = {
  findById: vi.fn(),
  findByEmail: vi.fn(),
  findByUsername: vi.fn(),
  create: vi.fn(),
  upsertByEmail: vi.fn(),
  setActive: vi.fn(),
  assignGlobalRole: vi.fn(),
  removeGlobalRole: vi.fn(),
} as unknown as IUserRepository;

const mockUpsert = userRepo.upsertByEmail as MockedFunction<typeof userRepo.upsertByEmail>;

beforeEach(() => {
  vi.clearAllMocks();
  mockUpsert.mockResolvedValue(makeUser());
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("upsertUserFromSupabase", () => {
  it("calls upsertByEmail with email and displayName from full_name", async () => {
    await upsertUserFromSupabase(userRepo, { payload: makePayload() });
    expect(mockUpsert).toHaveBeenCalledWith({
      email: "john@example.com",
      displayName: "John Doe",
    });
  });

  it("falls back to display_name when full_name is absent", async () => {
    await upsertUserFromSupabase(userRepo, {
      payload: makePayload({ user_metadata: { display_name: "JD" } }),
    });
    expect(mockUpsert).toHaveBeenCalledWith({
      email: "john@example.com",
      displayName: "JD",
    });
  });

  it("falls back to email local part when no user_metadata name", async () => {
    await upsertUserFromSupabase(userRepo, {
      payload: makePayload({ user_metadata: undefined }),
    });
    expect(mockUpsert).toHaveBeenCalledWith({
      email: "john@example.com",
      displayName: "john",
    });
  });

  it("returns the upserted user", async () => {
    const user = makeUser({ displayName: "John Doe" });
    mockUpsert.mockResolvedValue(user);
    const result = await upsertUserFromSupabase(userRepo, { payload: makePayload() });
    expect(result).toBe(user);
  });
});
