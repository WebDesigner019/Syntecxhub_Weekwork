import express, { type Express } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import swaggerUi from "swagger-ui-express";
import { parse } from "yaml";
import specText from "../../../lib/api-spec/openapi.yaml";
import { errorHandler } from "./lib/errors";
import { fileURLToPath } from "node:url";

const app: Express = express();
app.disable("x-powered-by");
app.set("query parser", "simple");

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(helmet({ contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } } }));
// No cross-origin browser access is needed. Postman and same-origin docs work.
app.use(cors({ origin: false }));
app.use(cookieParser());
app.use(rateLimit({
  windowMs: 60_000, limit: 120, standardHeaders: "draft-8", legacyHeaders: false,
  validate: { xForwardedForHeader: false },
  message: { error: { code: "RATE_LIMITED", message: "Too many requests. Retry after the indicated interval." } },
}));
app.use(express.json({ limit: "16kb", strict: true }));
app.use((_req, res, next) => { res.set("Cache-Control", "no-store"); next(); });

const spec = parse(specText);
// Keep the source title "Api" stable for codegen; brand the published docs.
spec.info.title = "Shelfwise Catalog API";
const taskManagerPathPrefix = "/task-manager/";
const taskManagerSchemaNames = new Set([
  "TaskManagerCredentialsInput",
  "TaskManagerUser",
  "TaskManagerSession",
  "TaskManagerTaskInput",
  "TaskManagerTaskUpdate",
  "TaskManagerTask",
  "TaskManagerTaskPage",
  "TaskManagerSummary",
]);
const taskManagerSpec = {
  ...spec,
  info: {
    ...spec.info,
    title: "Task Manager API",
    description: "Private task management API. Browser sessions use an HttpOnly JWT cookie. All task operations are scoped to the signed-in user.",
  },
  paths: Object.fromEntries(
    Object.entries(spec.paths).filter(([path]) => path.startsWith(taskManagerPathPrefix)),
  ),
  tags: spec.tags.filter((tag: { name: string }) => tag.name.startsWith("taskManager")),
  components: {
    schemas: Object.fromEntries(
      Object.entries(spec.components.schemas).filter(([name]) => taskManagerSchemaNames.has(name) || name === "ApiError"),
    ),
    securitySchemes: { taskManagerCookie: spec.components.securitySchemes.taskManagerCookie },
    responses: { Error: spec.components.responses.Error },
  },
};
const catalogSpec = {
  ...spec,
  paths: Object.fromEntries(
    Object.entries(spec.paths).filter(([path]) => !path.startsWith(taskManagerPathPrefix)),
  ),
  tags: spec.tags.filter((tag: { name: string }) => !tag.name.startsWith("taskManager")),
  components: {
    schemas: Object.fromEntries(
      Object.entries(spec.components.schemas).filter(([name]) => !taskManagerSchemaNames.has(name)),
    ),
    securitySchemes: Object.fromEntries(
      Object.entries(spec.components.securitySchemes).filter(([name]) => name !== "taskManagerCookie"),
    ),
    responses: spec.components.responses,
  },
};
// A standalone host serves this app at its root, unlike the /api preview mount.
app.get("/", (_req, res) => { res.redirect("/api/docs/"); });
app.get("/api", (_req, res) => { res.redirect("/api/docs/"); });
app.get("/api/openapi.json", (_req, res) => { res.json(catalogSpec); });
app.get("/api/task-manager/openapi.json", (_req, res) => { res.json(taskManagerSpec); });
app.get("/api/postman", (_req, res) => {
  res.download(fileURLToPath(new URL("./postman.json", import.meta.url)), "Shelfwise-Catalog-API.postman_collection.json");
});
app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(catalogSpec, {
  customSiteTitle: "Shelfwise Catalog API",
  swaggerOptions: { persistAuthorization: false, defaultModelsExpandDepth: -1 },
}));
app.use("/api/task-manager/docs", swaggerUi.serve, swaggerUi.setup(taskManagerSpec, {
  customSiteTitle: "Task Manager API",
  swaggerOptions: { persistAuthorization: false, defaultModelsExpandDepth: -1 },
}));
app.get("/api/task-manager/postman", (_req, res) => {
  res.download(fileURLToPath(new URL("./task-manager-postman.json", import.meta.url)), "Task-Manager.postman_collection.json");
});

app.use("/api", router);
app.use((_req, res) => { res.status(404).json({ error: { code: "NOT_FOUND", message: "Endpoint not found. See /api/docs/." } }); });
app.use(errorHandler);

export default app;
