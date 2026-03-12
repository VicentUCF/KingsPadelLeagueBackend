import { describe, it, expect, vi, beforeEach } from "vitest";
import type { MockedFunction } from "vitest";
import { assignGlobalRole, type AssignGlobalRoleInput } from "../assignGlobalRole";
import type { IUserRepository } from "../../../infrastructure/repositories/userRepository";
import type { User } from "../../../domain/user";
import {
  UserNotFoundError,
  UserRoleAlreadyAssignedError,
} from "../../../domain/errors/userErrors";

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

const INPUT: AssignGlobalRoleInput = {
  targetUserId: "user-target",
  role: "ADMIN",
  assignedByUserId: "user-admin",
};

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

const mockFindById = userRepo.findById as MockedFunction<typeof userRepo.findById>;
const mockAssignRole = userRepo.assignGlobalRole as MockedFunction<typeof userRepo.assignGlobalRole>;

beforeEach(() => {
  vi.clearAllMocks();
  mockAssignRole.mockResolvedValue(undefined);
  // First call = admin, second = target, third = re-fetch
  mockFindById
    .mockResolvedValueOnce(makeUser({ id: "user-admin" }))
    .mockResolvedValueOnce(makeUser({ id: "user-target" }))
    .mockResolvedValueOnce(makeUser({ id: "user-target", globalRoles: ["ADMIN"] }));
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("assignGlobalRole", () => {
  it("assigns the role and returns updated user", async () => {
    const result = await assignGlobalRole(userRepo, INPUT);
    expect(mockAssignRole).toHaveBeenCalledWith("user-target", "ADMIN");
    expect(result.globalRoles).toContain("ADMIN");
  });

  it("throws UserNotFoundError if admin does not exist", async () => {
    mockFindById.mockReset();
    mockFindById.mockResolvedValueOnce(null);
    await expect(assignGlobalRole(userRepo, INPUT)).rejects.toBeInstanceOf(UserNotFoundError);
  });

  it("throws UserNotFoundError if target user does not exist", async () => {
    mockFindById.mockReset();
    mockFindById
      .mockResolvedValueOnce(makeUser({ id: "user-admin" }))
      .mockResolvedValueOnce(null);
    await expect(assignGlobalRole(userRepo, INPUT)).rejects.toBeInstanceOf(UserNotFoundError);
  });

  it("throws UserRoleAlreadyAssignedError if target already has the role", async () => {
    mockFindById.mockReset();
    mockFindById
      .mockResolvedValueOnce(makeUser({ id: "user-admin" }))
      .mockResolvedValueOnce(makeUser({ id: "user-target", globalRoles: ["ADMIN"] }));
    await expect(assignGlobalRole(userRepo, INPUT)).rejects.toBeInstanceOf(UserRoleAlreadyAssignedError);
  });
});
