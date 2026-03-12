import { AppError } from "../../../../shared/errors/AppError";
import type { GlobalRole } from "../user";

export class UserNotFoundError extends AppError {
  constructor(id: string) {
    super(`User '${id}' not found`, "USER_NOT_FOUND", 404);
    Object.setPrototypeOf(this, UserNotFoundError.prototype);
  }
}

export class UserAlreadyExistsError extends AppError {
  constructor(field: "email" | "username", value: string) {
    super(
      `A user with ${field} '${value}' already exists`,
      "USER_ALREADY_EXISTS",
      409,
      { field, value }
    );
    Object.setPrototypeOf(this, UserAlreadyExistsError.prototype);
  }
}

export class UserInactiveError extends AppError {
  constructor(userId: string) {
    super(
      `User '${userId}' is inactive`,
      "USER_INACTIVE",
      403,
      { userId }
    );
    Object.setPrototypeOf(this, UserInactiveError.prototype);
  }
}

export class UserRoleAlreadyAssignedError extends AppError {
  constructor(userId: string, role: GlobalRole) {
    super(
      `User '${userId}' already has role '${role}'`,
      "USER_ROLE_ALREADY_ASSIGNED",
      409,
      { userId, role }
    );
    Object.setPrototypeOf(this, UserRoleAlreadyAssignedError.prototype);
  }
}

export class UserRoleNotFoundError extends AppError {
  constructor(userId: string, role: GlobalRole) {
    super(
      `User '${userId}' does not have role '${role}'`,
      "USER_ROLE_NOT_FOUND",
      404,
      { userId, role }
    );
    Object.setPrototypeOf(this, UserRoleNotFoundError.prototype);
  }
}
