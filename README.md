# Weekwork

A full-stack task manager for the Week 3 Web Development internship assignment. Weekwork brings assignments and next steps into a personal workspace, with a React frontend, an Express API, MongoDB persistence, and JWT-backed user sessions.

## What it demonstrates

- React task-management interface with registration, sign-in, task details, and CRUD.
- Node.js/Express API with request validation and auth middleware.
- MongoDB/Mongoose storage in `task_manager_users`, `task_manager_sessions`, and `task_manager_tasks`.
- Short-lived JWT sessions in HttpOnly cookies, with sign-out revocation.
- Per-user task ownership, search, status filters, sorting, pagination, and status totals.
- API specification and Postman examples.

The app calls its own API at `/api/task-manager`. No paid third-party API is needed. It uses the workspace's configured MongoDB URI; it does not use or alter Shelfwise product records.

## Replit preview

Start these existing managed workflows:

1. `artifacts/api-server: API Server`
2. `artifacts/task-manager: web`

The shared preview routes the web app at `/` and the API at `/api/task-manager`. The API requires `MONGODB_URI`, `CATALOG_API_KEY` for the existing Shelfwise API, and `SESSION_SECRET` for Task Manager's namespaced JWT signing key. In Replit, store these only in Secrets. Never paste credential values into this file or commit them.

Task Manager API resources:

- Interactive docs: `/api/task-manager/docs/`
- OpenAPI JSON: `/api/task-manager/openapi.json`
- Postman collection download: `/api/task-manager/postman`
- Current API health: `/api/healthz`

The catalog documentation remains separate at `/api/docs/` and `/api/openapi.json`.

## Local API setup

Use Node.js 24 and pnpm 10.26.1, matching the workspace's package settings.

1. Copy `.env.example` to `.env` and set your own MongoDB URI and random secrets locally. Do not commit `.env`.
2. Install workspace dependencies with `pnpm install --frozen-lockfile`.
3. Build the API with `pnpm --filter @workspace/api-server run build`.
4. Start it with `node --env-file=.env --enable-source-maps artifacts/api-server/dist/index.mjs`.
5. To run the API checks against that server, load `.env` values in the terminal (for example, `set -a; . ./.env; set +a`), then run `TASK_MANAGER_TEST_URL=http://localhost:5000/api/task-manager pnpm --filter @workspace/api-server run check:task-manager`.

The Replit browser preview uses the workspace path router for same-origin `/api` calls. For a standalone local frontend, use a local reverse proxy that routes `/api` to the API server; do not put credentials in frontend environment variables or browser storage.

## Authentication and safety

- Email is trimmed and normalized before uniqueness checks.
- Passwords are stored only as scrypt hashes.
- A signed HS256 JWT expires after eight hours. Its signing key is derived with a Task Manager-specific context from `SESSION_SECRET`.
- The JWT is sent only in the `task_manager_session` HttpOnly cookie; it is not returned in JSON. The API sets SameSite=Lax, and Replit's HTTPS preview may adapt this to SameSite=None; Secure so the cookie works inside the embedded preview. Mutating requests still require a matching same-origin `Origin`.
- A session record is checked for every protected request and is revoked on sign-out. Expired sessions are rejected even if the TTL cleanup index has not removed their record yet.
- Mutating browser requests require a matching `Origin`; cross-origin changes are rejected.
- Every task query includes the verified session owner's ID. A different user's task ID returns not found.
- `SESSION_SECRET`, `MONGODB_URI`, passwords, JWTs, and cookies must never be printed or committed.

This is a learning assignment, not a production identity service. It does not include email verification, password reset, multi-factor authentication, or social sign-in.

## Verification

- `pnpm run typecheck` checks the workspace.
- `pnpm --filter @workspace/api-server run check:task-manager` exercises auth, session expiry/revocation, validation, task CRUD, and user isolation. It creates uniquely named temporary users/tasks and removes only records associated with those users.
- `pnpm --filter @workspace/api-server run check:api` checks the separate Shelfwise API.
- `docs/task-manager/ASSIGNMENT_CHECKLIST.md` is the manual acceptance walkthrough.

Do not run the disposable API checks against a production database or a shared user account.

## Assignment submission

The Week 3 PDF asks for GitHub source in a `Syntecxhub_Project_Name` repository, a LinkedIn post mentioning `@Syntecxhub`, and submission through the official form. This project’s public source repository is [Syntecxhub_Weekwork](https://github.com/WebDesigner019/Syntecxhub_Weekwork). Confirm the official submission form’s cutoff before submitting. The Replit workspace has private historical attachments in its Git history, so this repository was populated from a reviewed source-only snapshot rather than a push of that history.
