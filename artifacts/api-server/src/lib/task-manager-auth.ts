import { createHmac, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import type { RequestHandler } from "express";
import { SignJWT, jwtVerify, type JWTPayload } from "jose";
import { ApiError } from "./errors";
import { TaskManagerSessionModel } from "../models/task-manager-session";
import { TaskManagerUser } from "../models/task-manager-user";

export const TASK_MANAGER_COOKIE = "task_manager_session";
const SESSION_DURATION_MS = 8 * 60 * 60 * 1000;
const JWT_ISSUER = "task-manager";
const JWT_AUDIENCE = "task-manager-web";

function derivePasswordKey(password: string, salt: string, length: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      password,
      salt,
      length,
      { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 },
      (error, derived) => {
        if (error) reject(error);
        else resolve(derived as Buffer);
      },
    );
  });
}

function signingKey(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new ApiError(503, "AUTH_NOT_CONFIGURED", "Task Manager session signing is not configured.");
  }
  // Domain separation gives Task Manager a dedicated signing key derived from
  // the existing secret without adding another credential to the workspace.
  return createHmac("sha256", secret).update("task-manager.jwt-signing.v1").digest();
}

export function assertTaskManagerAuthReady(): void {
  signingKey();
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const derived = await derivePasswordKey(password, salt, 64);
  return `scrypt-v1$${salt}$${derived.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  if (!stored) {
    // Keep the absent-account path close to the same expensive password check.
    await derivePasswordKey(password, "task-manager-unknown-user-salt", 64);
    return false;
  }
  const [version, salt, encoded] = stored.split("$");
  if (version !== "scrypt-v1" || !salt || !encoded || !/^[a-f0-9]{128}$/i.test(encoded)) {
    return false;
  }
  const expected = Buffer.from(encoded, "hex");
  const actual = await derivePasswordKey(password, salt, expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export async function issueTaskManagerSession(userId: string): Promise<{ token: string; expiresAt: Date }> {
  const tokenId = randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuer(JWT_ISSUER)
    .setAudience(JWT_AUDIENCE)
    .setSubject(userId)
    .setJti(tokenId)
    .setIssuedAt()
    .setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
    .sign(signingKey());

  await TaskManagerSessionModel.create({ tokenId, userId, expiresAt, revokedAt: null });
  return { token, expiresAt };
}

export function setTaskManagerCookie(
  res: Parameters<RequestHandler>[1],
  token: string,
  secure: boolean,
): void {
  res.cookie(TASK_MANAGER_COOKIE, token, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/api/task-manager",
    maxAge: SESSION_DURATION_MS,
  });
}

export function clearTaskManagerCookie(
  res: Parameters<RequestHandler>[1],
  secure: boolean,
): void {
  res.clearCookie(TASK_MANAGER_COOKIE, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/api/task-manager",
  });
}

function requestIsSecure(req: Parameters<RequestHandler>[0]): boolean {
  const forwardedProtocol = req.get("x-forwarded-proto")?.split(",")[0]?.trim();
  return process.env.NODE_ENV === "production" || forwardedProtocol === "https";
}

export const requireTaskManagerSameOrigin: RequestHandler = (req, res, next) => {
  const origin = req.get("origin");
  if (!origin) {
    next(new ApiError(403, "ORIGIN_REQUIRED", "A same-origin request is required."));
    return;
  }
  try {
    const parsedOrigin = new URL(origin);
    if (!["http:", "https:"].includes(parsedOrigin.protocol) || parsedOrigin.host !== req.get("host")) {
      next(new ApiError(403, "CROSS_ORIGIN_REQUEST", "Cross-origin changes are not allowed."));
      return;
    }
  } catch {
    next(new ApiError(403, "CROSS_ORIGIN_REQUEST", "Cross-origin changes are not allowed."));
    return;
  }
  if (req.get("sec-fetch-site") === "cross-site") {
    next(new ApiError(403, "CROSS_ORIGIN_REQUEST", "Cross-origin changes are not allowed."));
    return;
  }
  next();
};

export const requireTaskManagerAuth: RequestHandler = async (req, res, next) => {
  const token = req.cookies?.[TASK_MANAGER_COOKIE];
  if (typeof token !== "string" || token.length > 4096) {
    clearTaskManagerCookie(res, requestIsSecure(req));
    next(new ApiError(401, "UNAUTHENTICATED", "Sign in to use Task Manager."));
    return;
  }
  let payload: JWTPayload;
  try {
    ({ payload } = await jwtVerify(token, signingKey(), {
      algorithms: ["HS256"],
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      maxTokenAge: "8h",
      clockTolerance: 5,
    }));
  } catch (error) {
    if (error instanceof ApiError) {
      next(error);
      return;
    }
    clearTaskManagerCookie(res, requestIsSecure(req));
    next(new ApiError(401, "UNAUTHENTICATED", "Your session is invalid or has expired. Sign in again."));
    return;
  }
  if (!payload.sub || !payload.jti) {
    clearTaskManagerCookie(res, requestIsSecure(req));
    next(new ApiError(401, "UNAUTHENTICATED", "Your session is invalid or has expired. Sign in again."));
    return;
  }
  const session = await TaskManagerSessionModel.findOne({
    tokenId: payload.jti,
    userId: payload.sub,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  }).lean().maxTimeMS(5000);
  if (!session) {
    clearTaskManagerCookie(res, requestIsSecure(req));
    next(new ApiError(401, "UNAUTHENTICATED", "Your session is invalid or has expired. Sign in again."));
    return;
  }
  const user = await TaskManagerUser.findById(session.userId).lean().maxTimeMS(5000);
  if (!user) {
    clearTaskManagerCookie(res, requestIsSecure(req));
    next(new ApiError(401, "UNAUTHENTICATED", "Your session is invalid or has expired. Sign in again."));
    return;
  }
  res.locals.taskManagerUser = { id: String(user._id), email: user.email };
  res.locals.taskManagerTokenId = payload.jti;
  next();
};
