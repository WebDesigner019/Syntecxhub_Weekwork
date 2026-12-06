# Task Manager — Product Requirements

---

Version: 1.1
Last updated: 2026-12-05
Status: Approved for implementation
Owner: Replit Agent (Driver); internship student (Approver)

---

## Changelog

| Version | Date | Author | Change summary |
|---------|------------|--------|-----------------------------------|
| 1.0 | 2026-12-05 | Replit Agent | Initial draft based on the Week 3 assignment and student direction |
| 1.1 | 2026-12-05 | Replit Agent | Approved for implementation after the student accepted the build task |

## Executive summary

Build a focused, full-stack task manager for a student or early-career developer who needs to organize weekly internship assignments and demonstrate practical web development skills. The app combines a React interface, a Node.js/Express API, MongoDB persistence, and JWT-based authentication so each signed-in user can manage only their own tasks.

This is the selected Project 1 from the Week 3 Web Development assignment. The project will be developed as a learning and demonstration app, not as a replacement for a commercial project-management suite.

## Product context

### Problem

Interns need a simple place to record work, see what remains, and keep tasks organized between sessions. A plain API or static mockup cannot demonstrate the complete workflow expected here: a usable frontend connected to a persistent backend, with authenticated and protected task operations.

### Intended user

- **Primary user:** an individual intern or student managing their own assignments and everyday work.
- **Document audience:** the student building and explaining the project, plus an internship reviewer evaluating the implementation.
- **Team:** one intern working with Replit Agent.

### Product promise

A clear, dependable personal task space: sign in, capture the next task, keep its status current, and return later to find it saved.

## Goals and success measures

### Required outcomes

1. Demonstrate a working React frontend connected to a Node.js/Express backend.
2. Implement JWT-based user authentication.
3. Support task create, read, update, and delete operations.
4. Persist user and task data in MongoDB.
5. Protect task endpoints and data with authentication and user-ownership checks.
6. Provide a clean, responsive interface with form validation and understandable errors.

### Success criteria

- A new user can register, sign in, create a task, edit it, change its status, and delete it.
- Tasks remain available after refreshing and signing in again.
- A second user cannot see, read, change, or delete the first user's tasks.
- An unauthenticated request cannot access protected task operations.
- The main workflows are usable on desktop and mobile widths, with keyboard-accessible controls and readable contrast.
- The internship requirements are demonstrable from the running app and documented in the source repository.

This is a student project with no production analytics baseline; numeric adoption or retention targets would be fabricated and are intentionally omitted.

## Product scope

### Core user journeys

1. A visitor registers with an email and password, then enters their private task space.
2. A returning user signs in and sees only their own saved tasks.
3. The user creates a task, edits its details or status, and sees the saved result without needing to reload.
4. The user searches or filters their list, opens a task's details, and confirms before deleting it.
5. The user signs out; their session ends and their task data is cleared from the client.

### Functional requirements

#### Authentication

- Provide registration, sign-in, and sign-out.
- Validate and normalize email addresses; reject duplicate accounts with a useful message.
- Hash passwords before storing them. Never store or return plain-text passwords.
- Issue a signed, expiring JWT after successful sign-in.
- Transport the JWT in a browser-managed `HttpOnly` cookie rather than browser local storage.
- Validate the token and session on every protected request; reject missing, invalid, expired, or revoked sessions.
- Provide an authenticated current-user/session check so the frontend can restore its signed-in state after reload.
- Apply reasonable login and registration rate limits and avoid revealing whether an unknown email exists during sign-in.

#### Tasks

- Each task has a server-generated ID, owner ID, title, optional description, status, optional due date, and server-managed creation/update timestamps.
- Title is required and trimmed. Description is optional. Status is one of `todo`, `in_progress`, or `completed`.
- Due date is optional and represents a calendar date, not a timestamp. It can be changed or explicitly cleared during an edit.
- The server derives the owner from the verified session. Client-supplied owner IDs and timestamps are rejected or ignored safely.
- Users can create a task, list their tasks, retrieve one of their tasks, update their own task, and delete their own task.
- Unknown task IDs return a not-found response without exposing whether another user's task exists.
- Provide title search, status filtering, deterministic sorting, bounded pagination, and per-user counts by status.
- A successful create, edit, status change, or delete is reflected in the visible interface immediately and survives reload.

#### Interface states

- Registration and sign-in forms show field-level validation and useful server errors.
- Task creation and editing clearly distinguish required and optional information.
- Task lists provide honest loading, empty, no-search-results, and failure states.
- Destructive deletion requires an explicit confirmation.
- Session expiry returns the user to sign-in with a clear explanation.
- Avoid fake tasks, misleading statistics, decorative controls that do nothing, and placeholder copy in the finished app.

## Nonfunctional requirements

### Security and privacy

- Keep Task Manager routes in a separate API namespace such as `/api/task-manager`; do not change the behavior or authentication of Shelfwise Catalog routes.
- Use MongoDB/Mongoose with dedicated Task Manager user, session, and task collections/models. Do not repurpose or delete product records.
- Hash passwords using a modern adaptive password-hashing library; store only a dedicated signing secret in Replit Secrets.
- Set session cookies `HttpOnly`, `SameSite=Lax` or stricter where compatible, and `Secure` in production.
- Protect browser cookie-authenticated write requests with same-origin checks and reject cross-site mutation attempts.
- Revoke the server-side session when the user signs out; expire and clean session records safely.
- Do not log passwords, JWT values, cookies, MongoDB URIs, or request bodies containing credentials.
- Validate request parameters, query strings, and bodies; bound input lengths, page sizes, and search strings.

### Usability and quality

- Responsive behavior must cover mobile and desktop layouts.
- Use semantic controls, visible focus, keyboard operation, and sufficient text/control contrast.
- Keep time-sensitive values honest: due dates are date-only values and must not shift a day when viewed in another timezone.
- Keep client state scoped to the authenticated user and clear it when identity changes or sign-out occurs.
- The user interface must use the real API and database, not a front-end-only mock.
- Setup and verification instructions must work without a paid third-party API.

## API and data overview

### Account

- Email address, normalized for lookup and uniqueness.
- Password hash; never exposed in a response.
- Server-managed creation time and account ID.

### Session

- Server-side session identifier linked to one user.
- JWT identifier, expiry, and revocation state.
- No raw JWT stored or logged.

### Task

- ID and owner ID.
- Title and optional description.
- Status: `todo`, `in_progress`, or `completed`.
- Optional date-only due date.
- Creation and last-updated timestamps.

### API surface

- Register, sign in, sign out, and get the current authenticated user/session.
- Get the signed-in user's task summary and paginated/filterable task list.
- Create, retrieve, update, and delete a task, always scoped to the verified owner.

The exact request and response schemas, status codes, cookie behavior, and route names will be defined in OpenAPI before implementation.

## Design direction

This should feel like a thoughtfully made personal workbench for an intern: focused, human, and specific to getting real work finished—not a generic SaaS dashboard template. Use the provided visual brief in `docs/task-manager/DESIGN_BRIEF.md`.

References are functional inspiration only:

- Jira: structured work tracking and clear progress states.
- Trello: making task progress easy to scan.
- Todoist: approachable personal task capture and due-date organization.

Do not reproduce their names, logos, exact layouts, or proprietary visual identity. This app is deliberately smaller and more personal than a team project-management suite.

## No-goals

- The other two Week 3 project options.
- Teams, shared projects, invitations, roles, comments, activity feeds, or collaboration.
- Email verification, password-reset email delivery, social login, recurring tasks, reminders, calendar integration, file attachments, or real-time updates.
- AI-generated task plans, an AI API, or other external paid APIs.
- A marketing website, complex analytics, fabricated usage charts, or a production-grade identity provider.
- A custom domain, paid hosting, payment-card entry, automatic deployment, public GitHub upload, LinkedIn posting, or form submission as part of implementation.
- Changes to Shelfwise's product behavior, data, branding, or public repository.

## Alternatives and competitive context

This is a lightweight reference scan of official product pages, not a market-sizing exercise or claim that this student project competes with mature products.

| Reference | Observed product emphasis | Useful lesson | Deliberate difference |
|---|---|---|---|
| Jira | Structured project/task planning for teams and larger work | Make task state and next actions clear | No team workflows, issue hierarchy, agents, or enterprise configuration |
| Trello | Visual organization of tasks and workflows, including boards | Let users scan progress without reading every detail | Keep one personal task space; do not add board automation or integrations |
| Todoist | Fast personal task capture, organization, and due-date planning | Make adding and revisiting a task feel low-friction | No natural-language date engine, recurring tasks, reminders, or paid integrations |

Sources, accessed 2026-12-05:

- [Jira](https://www.atlassian.com/software/jira)
- [Trello](https://trello.com/home)
- [Todoist features](https://todoist.com/features)

## Delivery approach

1. Review and approve this PRD and the design brief.
2. Confirm the final app/repository name before public upload.
3. Create a separate React/Vite artifact and specify the OpenAPI contract before building frontend consumers.
4. Implement the isolated Express/MongoDB API and secure JWT session lifecycle.
5. Build the frontend against the real API with the dedicated design workflow.
6. Verify types, API behavior, authorization boundaries, and the sign-in/task journeys; fix issues found before preparing submission material.
7. Document setup, endpoints, limitations, demonstration steps, screenshots, and accurate submission copy.
8. Ask separately before any public upload, deployment, LinkedIn post, or official submission.

## Risks and open decisions

| Risk or decision | Handling |
|---|---|
| JWT storage and cross-site request protection are easy to get wrong | Use an HttpOnly cookie, short expiry, server-side revocation, and same-origin checks; verify them explicitly |
| Existing API server also serves Shelfwise | Add a distinct route namespace and separate docs/collection without changing catalog behavior |
| User-facing UI can look templated or decorative | Use the dedicated design brief, authentic task-management copy, and no fake data or inert controls |
| A paid third-party API may be mistaken as necessary | The application uses its own API; no paid external API is in scope |
| Hosting and public URL expectations are unsettled | Keep development in Replit and make no hosting or public-URL promise |
| Exact limits are implementation choices, not assignment specifications | Choose conservative documented limits during API design and record them in the README |
| Final name, public repository, and submission date | Confirm these with the student before the relevant submission step |

## Approval

- **Approver:** the internship student.
- **Decision requested:** approve or revise the product scope and the design brief before implementation begins.
