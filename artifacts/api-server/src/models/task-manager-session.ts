import mongoose, { Schema, type InferSchemaType } from "mongoose";

const taskManagerSessionSchema = new Schema(
  {
    tokenId: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, required: true, ref: "TaskManagerUser", index: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: "task_manager_sessions",
    strict: "throw",
  },
);

taskManagerSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
taskManagerSessionSchema.index({ userId: 1, revokedAt: 1, expiresAt: 1 });

export type TaskManagerSessionRecord = InferSchemaType<typeof taskManagerSessionSchema>;

export const TaskManagerSessionModel =
  mongoose.models.TaskManagerSession ??
  mongoose.model("TaskManagerSession", taskManagerSessionSchema);
