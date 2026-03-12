import type { FastifyError, FastifyReply, FastifyRequest } from "fastify";
import { ZodError } from "zod";
import { AppError } from "../errors/AppError";

interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

function buildErrorResponse(
  code: string,
  message: string,
  details?: unknown
): ErrorResponse {
  const error: ErrorResponse["error"] = { code, message };
  if (details !== undefined) {
    error.details = details;
  }
  return { error };
}

export function errorHandler(
  error: FastifyError | Error,
  _request: FastifyRequest,
  reply: FastifyReply
): void {
  // AppError: domain/application errors with known status codes
  if (error instanceof AppError) {
    void reply
      .status(error.statusCode)
      .send(buildErrorResponse(error.code, error.message, error.details));
    return;
  }

  // ZodError: input validation failures from HTTP layer
  // Zod v4 uses `.issues` (`.errors` was removed in v4)
  if (error instanceof ZodError) {
    const details = error.issues.map((issue) => ({
      field: issue.path.join("."),
      message: issue.message,
    }));
    void reply
      .status(400)
      .send(buildErrorResponse("VALIDATION_ERROR", "Validation failed", details));
    return;
  }

  // Fastify HTTP errors (e.g. from @fastify/sensible, 404 from unmatched routes)
  const fastifyError = error as FastifyError;
  if (fastifyError.statusCode !== undefined) {
    void reply
      .status(fastifyError.statusCode)
      .send(buildErrorResponse("HTTP_ERROR", fastifyError.message));
    return;
  }

  // Unexpected errors: mask internals in all environments for safety
  console.error("[unhandled error]", error);
  void reply
    .status(500)
    .send(buildErrorResponse("INTERNAL_ERROR", "An unexpected error occurred"));
}
