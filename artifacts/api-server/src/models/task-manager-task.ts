import mongoose, { Schema, type InferSchemaType } from "mongoose";

const taskManagerTaskSchema = new Schema(
  {
    ownerId: { type: Schema.Types.ObjectId, required: true, ref: "TaskManagerUser" },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: null, maxlength: 2000 },
    status: {
      type: String,
      enum: ["todo", "in_progress", "completed"],
      default: "todo",
      required: true,
    },
    // Store calendar dates as YYYY-MM-DD strings to avoid timezone shifts.
    dueDate: { type: String, default: null },
  },
  {
    timestamps: true,
    collection: "task_manager_tasks",
    strict: "throw",
  },
);

taskManagerTaskSchema.index({ ownerId: 1, createdAt: -1, _id: -1 });
taskManagerTaskSchema.index({ ownerId: 1, status: 1, createdAt: -1, _id: -1 });
taskManagerTaskSchema.index({ ownerId: 1, dueDate: 1, createdAt: -1 });

export type TaskManagerTaskRecord = InferSchemaType<typeof taskManagerTaskSchema>;

export const TaskManagerTaskModel =
  mongoose.models.TaskManagerTask ??
  mongoose.model("TaskManagerTask", taskManagerTaskSchema);
