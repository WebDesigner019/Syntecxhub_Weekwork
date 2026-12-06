import { Router, type IRouter } from "express";
import { requireDatabase } from "../../middlewares/catalog-security";
import authRouter from "./auth";
import tasksRouter from "./tasks";

const router: IRouter = Router();
router.use("/task-manager/auth", requireDatabase, authRouter);
router.use("/task-manager/tasks", requireDatabase, tasksRouter);

export default router;
