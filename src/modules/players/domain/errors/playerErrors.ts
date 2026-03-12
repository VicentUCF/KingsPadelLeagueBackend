import { AppError } from "../../../../shared/errors/AppError";

export class PlayerNotFoundError extends AppError {
  constructor(id: string) {
    super(`Player '${id}' not found`, "PLAYER_NOT_FOUND", 404);
  }
}

export class UserAlreadyLinkedToPlayerError extends AppError {
  constructor(userId: string) {
    super(
      `User '${userId}' is already linked to a player profile`,
      "USER_ALREADY_LINKED_TO_PLAYER",
      409
    );
  }
}
