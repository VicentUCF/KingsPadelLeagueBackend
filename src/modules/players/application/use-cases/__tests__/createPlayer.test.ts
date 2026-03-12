import { describe, it, expect, vi, beforeEach } from "vitest";
import type { MockedFunction } from "vitest";
import { createPlayer, type CreatePlayerInput } from "../createPlayer";
import type { IPlayerRepository } from "../../../infrastructure/repositories/playerRepository";
import type { IUserRepository } from "../../../../users/infrastructure/repositories/userRepository";
import type { Player } from "../../../domain/player";
import { UserAlreadyLinkedToPlayerError } from "../../../domain/errors/playerErrors";
import { UserNotFoundError } from "../../../../users/domain/errors/userErrors";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makePlayer(overrides: Partial<Player> = {}): Player {
  return {
    id: "player-1",
    userId: null,
    firstName: "Carlos",
    lastName: "García",
    nickName: null,
    fullName: null,
    profileImageUrl: null,
    birthDate: null,
    dominantSide: null,
    bio: null,
    isActive: true,
    createdAt: new Date("2025-01-01T00:00:00.000Z"),
    updatedAt: new Date("2025-01-01T00:00:00.000Z"),
    ...overrides,
  };
}

function makeValidInput(overrides: Partial<CreatePlayerInput> = {}): CreatePlayerInput {
  return {
    firstName: "Carlos",
    lastName: "García",
    ...overrides,
  };
}

function makeMockPlayerRepo(
  overrides: Partial<{ [K in keyof IPlayerRepository]: MockedFunction<IPlayerRepository[K]> }> = {}
): IPlayerRepository {
  return {
    create: vi.fn().mockResolvedValue(makePlayer()),
    findById: vi.fn().mockResolvedValue(null),
    findByUserId: vi.fn().mockResolvedValue(null),
    findAll: vi.fn().mockResolvedValue([]),
    ...overrides,
  };
}

function makeMockUserRepo(
  overrides: Partial<{ [K in keyof IUserRepository]: MockedFunction<IUserRepository[K]> }> = {}
) {
  return {
    findById: vi.fn().mockResolvedValue({ id: "user-1" }),
    ...overrides,
  } as unknown as IUserRepository;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("createPlayer", () => {
  let playerRepo: IPlayerRepository;
  let userRepo: IUserRepository;

  beforeEach(() => {
    playerRepo = makeMockPlayerRepo();
    userRepo = makeMockUserRepo();
  });

  it("creates a player without a userId (standalone profile)", async () => {
    const input = makeValidInput();

    const result = await createPlayer(playerRepo, userRepo, input);

    expect(userRepo.findById).not.toHaveBeenCalled();
    expect(playerRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ firstName: "Carlos", lastName: "García" })
    );
    expect(result.firstName).toBe("Carlos");
  });

  it("creates a player linked to a userId when user exists and is not yet linked", async () => {
    const input = makeValidInput({ userId: "user-1" });
    const expectedPlayer = makePlayer({ userId: "user-1" });
    (playerRepo.create as MockedFunction<IPlayerRepository["create"]>)
      .mockResolvedValue(expectedPlayer);

    const result = await createPlayer(playerRepo, userRepo, input);

    expect(userRepo.findById).toHaveBeenCalledWith("user-1");
    expect(playerRepo.findByUserId).toHaveBeenCalledWith("user-1");
    expect(result.userId).toBe("user-1");
  });

  it("throws UserNotFoundError when the userId does not correspond to an existing user", async () => {
    (userRepo.findById as MockedFunction<IUserRepository["findById"]>)
      .mockResolvedValue(null);

    await expect(
      createPlayer(playerRepo, userRepo, makeValidInput({ userId: "nonexistent" }))
    ).rejects.toThrow(UserNotFoundError);

    expect(playerRepo.create).not.toHaveBeenCalled();
  });

  it("throws UserAlreadyLinkedToPlayerError when user already has a player profile", async () => {
    (playerRepo.findByUserId as MockedFunction<IPlayerRepository["findByUserId"]>)
      .mockResolvedValue(makePlayer({ userId: "user-1" }));

    await expect(
      createPlayer(playerRepo, userRepo, makeValidInput({ userId: "user-1" }))
    ).rejects.toThrow(UserAlreadyLinkedToPlayerError);

    expect(playerRepo.create).not.toHaveBeenCalled();
  });

  it("creates a player with dominantSide set", async () => {
    const input = makeValidInput({ dominantSide: "REVES" });
    const expectedPlayer = makePlayer({ dominantSide: "REVES" });
    (playerRepo.create as MockedFunction<IPlayerRepository["create"]>)
      .mockResolvedValue(expectedPlayer);

    const result = await createPlayer(playerRepo, userRepo, input);

    expect(playerRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ dominantSide: "REVES" })
    );
    expect(result.dominantSide).toBe("REVES");
  });
});
