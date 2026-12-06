import { Router, type IRouter } from "express";
import healthRouter from "./health";
import productsRouter from "./products";
import taskManagerRouter from "./task-manager";

const router: IRouter = Router();

router.use(healthRouter);
router.use(productsRouter);
router.use(taskManagerRouter);

export default router;
