import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod/v4";

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  if (error instanceof ZodError) {
    res.status(400).json({ error: {
      code: "VALIDATION_ERROR",
      message: "Request validation failed",
      details: error.issues.map((issue) => ({
        field: issue.path.join(".") || "request", message: issue.message,
      })),
    } });
    return;
  }
  if (error instanceof ApiError) {
    res.status(error.status).json({ error: { code: error.code, message: error.message } });
    return;
  }
  if (error?.type === "entity.parse.failed") {
    res.status(400).json({ error: { code: "INVALID_JSON", message: "Request body must be valid JSON" } });
    return;
  }
  if (error?.type === "entity.too.large") {
    res.status(413).json({ error: { code: "BODY_TOO_LARGE", message: "Request body must not exceed 16 KB" } });
    return;
  }
  // Response-contract failures indicate a server bug, not invalid client input.
  if (error?.name?.startsWith("Mongo") || error?.name === "MongooseError") {
    req.log.error("MongoDB operation failed");
    res.status(503).json({ error: { code: "DATABASE_UNAVAILABLE", message: "Database temporarily unavailable. Try again later." } });
    return;
  }
  req.log.error({ errorType: error?.name ?? "UnknownError" }, "Unexpected request failure");
  res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "An unexpected error occurred" } });
};
