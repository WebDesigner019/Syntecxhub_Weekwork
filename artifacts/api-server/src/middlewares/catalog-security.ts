import { createHash, timingSafeEqual } from "node:crypto";
import type { RequestHandler } from "express";
import { databaseConnected } from "../lib/mongo";
import { ApiError } from "../lib/errors";

export const requireDatabase: RequestHandler = (_req, _res, next) => {
  next(databaseConnected() ? undefined : new ApiError(503, "DATABASE_UNAVAILABLE", "MongoDB is not connected. Check server configuration or try again later."));
};

export const requireApiKey: RequestHandler = (req, res, next) => {
  const expected = process.env.CATALOG_API_KEY;
  if (!expected || expected.length < 32) {
    next(new ApiError(503, "AUTH_NOT_CONFIGURED", "A CATALOG_API_KEY of at least 32 characters must be configured."));
    return;
  }
  const match = /^Bearer ([^\s]+)$/i.exec(req.get("authorization") ?? "");
  const digest = (value: string) => createHash("sha256").update(value).digest();
  if (!match?.[1] || !timingSafeEqual(digest(match[1]), digest(expected))) {
    res.set("WWW-Authenticate", 'Bearer realm="catalog"');
    next(new ApiError(401, "UNAUTHORIZED", "A valid Bearer API key is required for this operation."));
    return;
  }
  next();
};

export const requireJson: RequestHandler = (req, _res, next) => {
  next(req.is("application/json") ? undefined : new ApiError(415, "UNSUPPORTED_MEDIA_TYPE", "Use Content-Type: application/json."));
};
