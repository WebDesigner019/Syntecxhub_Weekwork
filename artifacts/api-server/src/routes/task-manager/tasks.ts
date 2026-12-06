import { Router, type IRouter, type Response } from "express";
import mongoose from "mongoose";
import {
  CreateTaskManagerTaskResponse,
  DeleteTaskManagerTaskParams,
  GetTaskManagerSummaryResponse,
  GetTaskManagerTaskParams,
  GetTaskManagerTaskResponse,
  ListTaskManagerTasksResponse,
  UpdateTaskManagerTaskParams,
  UpdateTaskManagerTaskResponse,
} from "@workspace/api-zod";
import { ApiError } from "../../lib/errors";
import { escapeRegex, validateResponse } from "../../lib/product-validation";
import { requireTaskManagerAuth, requireTaskManagerSameOrigin } from "../../lib/task-manager-auth";
import { parseTaskId, taskInput, taskQuery, taskUpdate } from "../../lib/task-manager-validation";
import { TaskManagerTaskModel } from "../../models/task-manager-task";

const router: IRouter = Router();
router.use(requireTaskManagerAuth);

function ownerId(res: Response): mongoose.Types.ObjectId {
  return new mongoose.Types.ObjectId(res.locals.taskManagerUser.id as string);
}

function serializeTask(task: Record<string, any>) {
  return {
    id: String(task._id),
    title: task.title,
    description: task.description ?? null,
    status: task.status,
    dueDate: task.dueDate ?? null,
    createdAt: task.createdAt,
    updatedAt: task.updatedAt,
  };
}

router.get("/summary", async (_req, res): Promise<void> => {
  const [summary] = await TaskManagerTaskModel.aggregate([
    { $match: { ownerId: ownerId(res) } },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        todo: { $sum: { $cond: [{ $eq: ["$status", "todo"] }, 1, 0] } },
        inProgress: { $sum: { $cond: [{ $eq: ["$status", "in_progress"] }, 1, 0] } },
        completed: { $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] } },
      },
    },
  ]).option({ maxTimeMS: 5000 });
  res.json(GetTaskManagerSummaryResponse.parse(summary ?? { total: 0, todo: 0, inProgress: 0, completed: 0 }));
});

router.get("/", async (req, res): Promise<void> => {
  const query = taskQuery.parse(req.query);
  const page = query.page ?? 1;
  const limit = query.limit ?? 10;
  const match: Record<string, unknown> = { ownerId: ownerId(res) };
  if (query.status && query.status !== "all") match.status = query.status;
  if (query.search) {
    const search = { $regex: escapeRegex(query.search), $options: "i" };
    match.$or = [{ title: search }, { description: search }];
  }
  const sorts: Record<string, Record<string, 1 | -1>> = {
    newest: { createdAt: -1, _id: -1 },
    oldest: { createdAt: 1, _id: 1 },
    due_asc: { _dueDateMissing: 1, dueDate: 1, createdAt: -1, _id: -1 },
    title_asc: { title: 1, _id: 1 },
    updated_desc: { updatedAt: -1, _id: -1 },
  };
  const [result] = await TaskManagerTaskModel.aggregate([
    { $match: match },
    { $addFields: { _dueDateMissing: { $cond: [{ $eq: ["$dueDate", null] }, 1, 0] } } },
    { $sort: sorts[query.sort ?? "newest"]! },
    {
      $facet: {
        data: [{ $skip: (page - 1) * limit }, { $limit: limit }],
        count: [{ $count: "total" }],
      },
    },
  ]).option({ maxTimeMS: 5000 });
  const total = result?.count?.[0]?.total ?? 0;
  const totalPages = Math.ceil(total / limit);
  res.json(validateResponse(ListTaskManagerTasksResponse, {
    data: (result?.data ?? []).map(serializeTask),
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1 && total > 0,
    },
  }));
});

router.post("/", requireTaskManagerSameOrigin, async (req, res): Promise<void> => {
  const input = taskInput.parse(req.body);
  const task = await TaskManagerTaskModel.create({
    ownerId: ownerId(res),
    title: input.title,
    description: input.description?.trim() || null,
    status: input.status ?? "todo",
    dueDate: input.dueDate ?? null,
  });
  res.status(201).json(validateResponse(CreateTaskManagerTaskResponse, serializeTask(task.toObject())));
});

router.get("/:id", async (req, res): Promise<void> => {
  const { id } = GetTaskManagerTaskParams.parse({ id: parseTaskId(req.params.id) });
  const task = await TaskManagerTaskModel.findOne({ _id: id, ownerId: ownerId(res) }).lean().maxTimeMS(5000);
  if (!task) throw new ApiError(404, "TASK_NOT_FOUND", "Task not found.");
  res.json(validateResponse(GetTaskManagerTaskResponse, serializeTask(task)));
});

router.patch("/:id", requireTaskManagerSameOrigin, async (req, res): Promise<void> => {
  const { id } = UpdateTaskManagerTaskParams.parse({ id: parseTaskId(req.params.id) });
  const input = taskUpdate.parse(req.body);
  const update: Record<string, unknown> = { ...input };
  if (input.description !== undefined) update.description = input.description?.trim() || null;
  const task = await TaskManagerTaskModel.findOneAndUpdate(
    { _id: id, ownerId: ownerId(res) },
    { $set: update },
    { returnDocument: "after", runValidators: true },
  ).lean().maxTimeMS(5000);
  if (!task) throw new ApiError(404, "TASK_NOT_FOUND", "Task not found.");
  res.json(validateResponse(UpdateTaskManagerTaskResponse, serializeTask(task)));
});

router.delete("/:id", requireTaskManagerSameOrigin, async (req, res): Promise<void> => {
  const { id } = DeleteTaskManagerTaskParams.parse({ id: parseTaskId(req.params.id) });
  const task = await TaskManagerTaskModel.findOneAndDelete({ _id: id, ownerId: ownerId(res) }).maxTimeMS(5000);
  if (!task) throw new ApiError(404, "TASK_NOT_FOUND", "Task not found.");
  res.status(204).end();
});

export default router;
