import { z } from "zod/v4";
import {
  CreateTaskManagerTaskBody,
  ListTaskManagerTasksQueryParams,
  UpdateTaskManagerTaskBody,
} from "@workspace/api-zod";
import { ApiError } from "./errors";

const dateOnlyPattern = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDateOnly(value: string): boolean {
  if (!dateOnlyPattern.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year!, month! - 1, day!));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month! - 1 && date.getUTCDate() === day;
}

const dueDateSchema = z.string().refine(isValidDateOnly, "Enter a real calendar date in YYYY-MM-DD format");

export const taskInput = CreateTaskManagerTaskBody.extend({
  title: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2000).nullable().optional(),
  dueDate: dueDateSchema.nullable().optional(),
}).strict();

export const taskUpdate = UpdateTaskManagerTaskBody.extend({
  title: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  dueDate: dueDateSchema.nullable().optional(),
}).strict().refine((body) => Object.keys(body).length > 0, "Provide at least one task field to update");

const rawTaskQuery = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.string().optional(),
  sort: z.string().optional(),
  page: z.string().regex(/^[1-9]\d*$/, "Page must be a positive integer").optional(),
  limit: z.string().regex(/^[1-9]\d*$/, "Limit must be a positive integer").optional(),
}).strict();

export const taskQuery = rawTaskQuery.transform((query) => ListTaskManagerTasksQueryParams.parse(query));

export function parseTaskId(raw: string | string[]): string {
  const id = Array.isArray(raw) ? raw[0] : raw;
  if (!id || !/^[a-fA-F0-9]{24}$/.test(id)) {
    throw new ApiError(400, "INVALID_TASK_ID", "Task ID must be a valid MongoDB ID.");
  }
  return id;
}
