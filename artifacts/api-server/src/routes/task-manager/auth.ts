import { Router, type IRouter } from "express";
import { rateLimit } from "express-rate-limit";
import { RegisterTaskManagerAccountBody, LoginTaskManagerAccountBody, RegisterTaskManagerAccountResponse, LoginTaskManagerAccountResponse, GetTaskManagerSessionResponse } from "@workspace/api-zod";
import { ApiError } from "../../lib/errors";
import { assertTaskManagerAuthReady, clearTaskManagerCookie, issueTaskManagerSession, requireTaskManagerAuth, requireTaskManagerSameOrigin, setTaskManagerCookie, hashPassword, verifyPassword } from "../../lib/task-manager-auth";
import { TaskManagerSessionModel } from "../../models/task-manager-session";
import { TaskManagerUser } from "../../models/task-manager-user";

const router: IRouter = Router();
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  validate: { xForwardedForHeader: false },
  message: { error: { code: "AUTH_RATE_LIMITED", message: "Too many sign-in attempts. Try again later." } },
});

router.post("/register", requireTaskManagerSameOrigin, authLimiter, async (req, res): Promise<void> => {
  assertTaskManagerAuthReady();
  const input = RegisterTaskManagerAccountBody.extend({
    email: RegisterTaskManagerAccountBody.shape.email.transform((value) => value.trim().toLowerCase()),
  }).strict().parse(req.body);
  const email = input.email;
  try {
    const user = await TaskManagerUser.create({ email, passwordHash: await hashPassword(input.password) });
    const { token } = await issueTaskManagerSession(String(user._id));
    const secure = process.env.NODE_ENV === "production" || req.get("x-forwarded-proto")?.split(",")[0]?.trim() === "https";
    setTaskManagerCookie(res, token, secure);
    res.status(201).json(RegisterTaskManagerAccountResponse.parse({
      user: { id: String(user._id), email: user.email },
    }));
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === 11000) {
      throw new ApiError(409, "EMAIL_ALREADY_REGISTERED", "An account with this email already exists.");
    }
    throw error;
  }
});

router.post("/login", requireTaskManagerSameOrigin, authLimiter, async (req, res): Promise<void> => {
  assertTaskManagerAuthReady();
  const input = LoginTaskManagerAccountBody.extend({
    email: LoginTaskManagerAccountBody.shape.email.transform((value) => value.trim().toLowerCase()),
  }).strict().parse(req.body);
  const user = await TaskManagerUser.findOne({ email: input.email }).select("+passwordHash").lean().maxTimeMS(5000);
  const valid = await verifyPassword(input.password, user?.passwordHash ?? null);
  if (!user || !valid) {
    throw new ApiError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
  }
  const { token } = await issueTaskManagerSession(String(user._id));
  const secure = process.env.NODE_ENV === "production" || req.get("x-forwarded-proto")?.split(",")[0]?.trim() === "https";
  setTaskManagerCookie(res, token, secure);
  res.json(LoginTaskManagerAccountResponse.parse({
    user: { id: String(user._id), email: user.email },
  }));
});

router.get("/me", requireTaskManagerAuth, (req, res): void => {
  res.json(GetTaskManagerSessionResponse.parse({ user: res.locals.taskManagerUser }));
});

router.post("/logout", requireTaskManagerSameOrigin, requireTaskManagerAuth, async (_req, res): Promise<void> => {
  await TaskManagerSessionModel.updateOne(
    { tokenId: res.locals.taskManagerTokenId, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  ).maxTimeMS(5000);
  const forwardedProtocol = _req.get("x-forwarded-proto")?.split(",")[0]?.trim();
  clearTaskManagerCookie(res, process.env.NODE_ENV === "production" || forwardedProtocol === "https");
  res.status(204).end();
});

export default router;
