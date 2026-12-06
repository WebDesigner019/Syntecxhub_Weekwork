import mongoose from "mongoose";
import { logger } from "./logger";

mongoose.set("bufferCommands", false);
mongoose.set("strictQuery", true);

export function databaseConnected(): boolean {
  return mongoose.connection.readyState === 1;
}

export async function connectMongo(): Promise<void> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is required");
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 8000,
    connectTimeoutMS: 8000,
    maxPoolSize: 10,
    autoIndex: true,
  });
  logger.info("MongoDB connected");
}

export function startMongo(): void {
  const attempt = async (): Promise<void> => {
    try {
      await connectMongo();
    } catch {
      // Never log driver errors: they may contain connection credentials.
      logger.error("MongoDB connection failed. Check MONGODB_URI, Atlas network access, and database-user permissions. Retrying in 30 seconds.");
      const retry = setTimeout(() => void attempt(), 30000);
      retry.unref();
    }
  };
  mongoose.connection.on("error", () => logger.warn("MongoDB connection error"));
  mongoose.connection.on("disconnected", () => logger.warn("MongoDB disconnected"));
  void attempt();
}
