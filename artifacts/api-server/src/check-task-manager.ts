/**
 * Focused Task Manager HTTP checks. Creates two disposable users and tasks,
 * tests auth/ownership/validation, then removes only records created here.
 * Never prints passwords, cookies, tokens, or connection strings.
 */
import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { SignJWT } from "jose";
import {
  CreateTaskManagerTaskResponse,
  GetTaskManagerSessionResponse,
  GetTaskManagerSummaryResponse,
  GetTaskManagerTaskResponse,
  ListTaskManagerTasksResponse,
  UpdateTaskManagerTaskResponse,
} from "@workspace/api-zod";
import { connectMongo } from "./lib/mongo";
import { TaskManagerSessionModel } from "./models/task-manager-session";
import { TaskManagerTaskModel } from "./models/task-manager-task";
import { TaskManagerUser } from "./models/task-manager-user";

const base = (process.env.TASK_MANAGER_TEST_URL ?? "http://localhost:80/api/task-manager").replace(/\/$/, "");
const origin = new URL(base).origin;
const emailA = `task-check-${randomUUID()}@example.invalid`;
const emailB = `task-check-${randomUUID()}@example.invalid`;
const password = `Test-${randomUUID()}-Pass`;
const emails = [emailA, emailB];
let checks = 0;
let cookieA = "";
let cookieB = "";
let userAId = "";
let taskAId = "";

async function request(
  path: string,
  expected: number,
  options: { method?: string; body?: unknown; cookie?: string; origin?: string; omitOrigin?: boolean } = {},
): Promise<{ response: Response; body: any }> {
  const method = options.method ?? "GET";
  const headers = new Headers();
  if (!options.omitOrigin && !["GET", "HEAD"].includes(method)) {
    headers.set("Origin", options.origin ?? origin);
  }
  if (options.body !== undefined) headers.set("Content-Type", "application/json");
  if (options.cookie) headers.set("Cookie", options.cookie);
  const response = await fetch(`${base}${path}`, {
    method,
    headers,
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
  assert.equal(response.status, expected, `${method} ${path.split("?")[0]} expected ${expected}, got ${response.status}`);
  checks += 1;
  if (expected === 204) return { response, body: undefined };
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    body = undefined;
  }
  return { response, body };
}

function cookieFrom(response: Response): string {
  const setCookie = response.headers.get("set-cookie");
  assert.ok(setCookie, "Auth response should set a session cookie");
  assert.ok(/HttpOnly/i.test(setCookie!), "Auth cookie is missing HttpOnly.");
  assert.ok(/SameSite=(Lax|None)/i.test(setCookie!), "Auth cookie is missing a supported SameSite policy.");
  if (new URL(base).protocol === "https:") assert.ok(/Secure/i.test(setCookie!), "HTTPS auth cookie is missing Secure.");
  return setCookie!.split(";", 1)[0]!;
}

async function expiredToken(userId: string): Promise<string> {
  const secret = process.env.SESSION_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) throw new Error("SESSION_SECRET is unavailable or too short");
  const key = createHmac("sha256", secret).update("task-manager.jwt-signing.v1").digest();
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuer("task-manager")
    .setAudience("task-manager-web")
    .setSubject(userId)
    .setJti(randomUUID())
    .setIssuedAt(now - 120)
    .setExpirationTime(now - 60)
    .sign(key);
}

async function run(): Promise<void> {
  await connectMongo();
  try {
    await request("/tasks", 401);
    await request("/auth/register", 403, { method: "POST", body: { email: emailA, password }, omitOrigin: true });
    await request("/auth/register", 403, { method: "POST", body: { email: emailA, password }, origin: "https://attacker.invalid" });
    await request("/auth/register", 400, { method: "POST", body: { email: "invalid", password: "short" } });

    const registeredA = await request("/auth/register", 201, {
      method: "POST",
      body: { email: emailA, password },
    });
    const sessionA = GetTaskManagerSessionResponse.parse(registeredA.body);
    assert.equal(sessionA.user.email, emailA);
    userAId = sessionA.user.id;
    cookieA = cookieFrom(registeredA.response);
    assert.ok(!JSON.stringify(registeredA.body).includes(cookieA.split("=")[1]));

    await request("/auth/register", 409, { method: "POST", body: { email: emailA, password } });
    const current = GetTaskManagerSessionResponse.parse((await request("/auth/me", 200, { cookie: cookieA })).body);
    assert.equal(current.user.id, userAId);

    const invalidOwner = await request("/tasks", 400, {
      method: "POST",
      cookie: cookieA,
      body: { title: "forged owner", ownerId: new mongoose.Types.ObjectId().toString() },
    });
    assert.ok(invalidOwner.body);
    await request("/tasks", 403, {
      method: "POST",
      cookie: cookieA,
      origin: "https://attacker.invalid",
      body: { title: "cross-origin task" },
    });
    await request("/tasks", 400, { method: "POST", cookie: cookieA, body: { title: "   " } });

    const created = CreateTaskManagerTaskResponse.parse((await request("/tasks", 201, {
      method: "POST",
      cookie: cookieA,
      body: { title: "  Verify private task  ", description: "temporary test", dueDate: null },
    })).body);
    taskAId = created.id;
    assert.equal(created.title, "Verify private task");
    assert.equal(created.status, "todo");
    assert.equal(created.dueDate, null);

    const secondCreated = CreateTaskManagerTaskResponse.parse((await request("/tasks", 201, {
      method: "POST",
      cookie: cookieA,
      body: { title: "Due date regression check", status: "in_progress", dueDate: "2027-01-30" },
    })).body);
    const secondTaskId = secondCreated.id;
    await request("/tasks", 400, {
      method: "POST",
      cookie: cookieA,
      body: { title: "Invalid calendar date", dueDate: "2027-02-30" },
    });
    await request("/tasks?search=one&search=two", 400, { cookie: cookieA });
    await request("/tasks?page=0", 400, { cookie: cookieA });

    const list = ListTaskManagerTasksResponse.parse((await request("/tasks?search=verify%20private&status=todo", 200, { cookie: cookieA })).body);
    assert.equal(list.pagination.total, 1);
    assert.equal(list.data[0]?.id, taskAId);
    const summaryA = GetTaskManagerSummaryResponse.parse((await request("/tasks/summary", 200, { cookie: cookieA })).body);
    assert.deepEqual(summaryA, { total: 2, todo: 1, inProgress: 1, completed: 0 });
    const duePageOne = ListTaskManagerTasksResponse.parse((await request("/tasks?sort=due_asc&page=1&limit=1", 200, { cookie: cookieA })).body);
    const duePageTwo = ListTaskManagerTasksResponse.parse((await request("/tasks?sort=due_asc&page=2&limit=1", 200, { cookie: cookieA })).body);
    assert.equal(duePageOne.data[0]?.id, secondTaskId, "Dated tasks sort before tasks without a due date");
    assert.equal(duePageOne.pagination.hasNextPage, true);
    assert.equal(duePageTwo.data[0]?.id, taskAId);
    assert.equal(duePageTwo.pagination.hasPreviousPage, true);
    const found = GetTaskManagerTaskResponse.parse((await request(`/tasks/${taskAId}`, 200, { cookie: cookieA })).body);
    assert.equal(found.title, "Verify private task");
    await request("/tasks/not-an-id", 400, { cookie: cookieA });

    const updated = UpdateTaskManagerTaskResponse.parse((await request(`/tasks/${taskAId}`, 200, {
      method: "PATCH",
      cookie: cookieA,
      body: { status: "completed", dueDate: "2027-03-01" },
    })).body);
    assert.equal(updated.status, "completed");
    assert.equal(updated.dueDate, "2027-03-01");
    const cleared = UpdateTaskManagerTaskResponse.parse((await request(`/tasks/${taskAId}`, 200, {
      method: "PATCH",
      cookie: cookieA,
      body: { dueDate: null },
    })).body);
    assert.equal(cleared.dueDate, null);
    await request(`/tasks/${taskAId}`, 400, { method: "PATCH", cookie: cookieA, body: {} });

    const registeredB = await request("/auth/register", 201, {
      method: "POST",
      body: { email: emailB, password },
    });
    const sessionB = GetTaskManagerSessionResponse.parse(registeredB.body);
    cookieB = cookieFrom(registeredB.response);
    const listB = ListTaskManagerTasksResponse.parse((await request("/tasks", 200, { cookie: cookieB })).body);
    assert.equal(listB.pagination.total, 0);
    const summaryB = GetTaskManagerSummaryResponse.parse((await request("/tasks/summary", 200, { cookie: cookieB })).body);
    assert.deepEqual(summaryB, { total: 0, todo: 0, inProgress: 0, completed: 0 });
    await request(`/tasks/${taskAId}`, 404, { cookie: cookieB });
    await request(`/tasks/${taskAId}`, 404, { method: "PATCH", cookie: cookieB, body: { title: "attempt" } });
    await request(`/tasks/${taskAId}`, 404, { method: "DELETE", cookie: cookieB });

    await request(`/tasks/${secondTaskId}`, 204, { method: "DELETE", cookie: cookieA });
    const login = await request("/auth/login", 200, { method: "POST", body: { email: emailA, password } });
    cookieA = cookieFrom(login.response);
    await request("/auth/login", 401, { method: "POST", body: { email: emailA, password: `${password}-wrong` } });
    const expired = await expiredToken(userAId);
    await request("/auth/me", 401, { cookie: `${cookieA.split("=")[0]}=${expired}` });
    const tampered = `${cookieA.slice(0, -1)}x`;
    await request("/auth/me", 401, { cookie: tampered });
    await request("/auth/logout", 204, { method: "POST", cookie: cookieA });
    await request("/tasks", 401, { cookie: cookieA });

    process.stdout.write(`PASS: ${checks} Task Manager HTTP checks; auth, JWT expiry/revocation, validation, task persistence, and two-user isolation verified.\n`);
  } finally {
    const users = await TaskManagerUser.find({ email: { $in: emails } }).select("_id").lean();
    const userIds = users.map((user) => user._id);
    if (userIds.length) {
      await TaskManagerTaskModel.deleteMany({ ownerId: { $in: userIds } });
      await TaskManagerSessionModel.deleteMany({ userId: { $in: userIds } });
      await TaskManagerUser.deleteMany({ _id: { $in: userIds } });
    }
    await mongoose.disconnect();
  }
}

run().catch((error: unknown) => {
  process.stderr.write(`FAIL: ${error instanceof Error ? error.message : "Task Manager API check failed"}\n`);
  process.exitCode = 1;
});
