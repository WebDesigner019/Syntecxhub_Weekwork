import mongoose, { Schema, type InferSchemaType } from "mongoose";

const taskManagerUserSchema = new Schema(
  {
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    passwordHash: { type: String, required: true, select: false },
  },
  {
    timestamps: true,
    collection: "task_manager_users",
    strict: "throw",
  },
);

taskManagerUserSchema.index({ email: 1 }, { unique: true });

export type TaskManagerUserRecord = InferSchemaType<typeof taskManagerUserSchema>;

export const TaskManagerUser =
  mongoose.models.TaskManagerUser ??
  mongoose.model("TaskManagerUser", taskManagerUserSchema);
