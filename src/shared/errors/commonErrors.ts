import { AppError } from "./AppError";

/**
 * Thrown when an optimistic lock check fails (version mismatch).
 * Indicates a concurrent modification — the caller should retry.
 */
export class OptimisticLockConflictError extends AppError {
  constructor(resourceId: string) {
    super(
      `Concurrent modification detected for '${resourceId}' — please retry`,
      "OPTIMISTIC_LOCK_CONFLICT",
      409,
      { resourceId }
    );
  }
}
