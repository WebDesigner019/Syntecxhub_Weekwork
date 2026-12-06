import { Router, type IRouter } from "express";
import { HealthCheckResponse } from "@workspace/api-zod";
import { databaseConnected } from "../lib/mongo";

const router: IRouter = Router();

router.get("/healthz", (_req, res) => {
  const connected = databaseConnected();
  const data = HealthCheckResponse.parse({ status: connected ? "ok" : "degraded", database: connected ? "connected" : "disconnected" });
  res.status(connected ? 200 : 503).json(data);
});

export default router;
