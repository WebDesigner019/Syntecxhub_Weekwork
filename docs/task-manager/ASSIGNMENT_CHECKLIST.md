# Task Manager — Assignment Checklist

This checklist separates the Week 3 PDF requirements from proposed product improvements. It is an implementation and demonstration checklist, not evidence that work has already been completed.

## Direct requirements from the Week 3 assignment

| Assignment requirement | Planned evidence | Status |
|---|---|---|
| Full-stack task manager application | Separate React artifact connected to Express API and MongoDB | Implemented; verification below |
| JWT user authentication | Registration/sign-in endpoints, HttpOnly session cookie, protected routes | Implemented; API-verified |
| Create, read, update, and delete tasks | Workspace/detail UI and owner-scoped API operations | Implemented; API-verified |
| React frontend | Responsive sign-in, registration, workspace, and task-detail screens | Built; signed-in browser flow verified at desktop and 390px mobile |
| Node.js/Express backend | Separate Task Manager API routes and docs | Implemented; API-verified |
| Store tasks in MongoDB | Dedicated Task Manager collections, separate from product data | Implemented; API-verified |
| Secure endpoints with middleware | Session validation, same-origin writes, and per-user ownership | Implemented; two-user API-verified |

## Verification record

- Workspace TypeScript check: pass.
- Production frontend build: pass; Vite emitted non-blocking dependency annotation and bundle-size warnings.
- Task Manager API integration checks: 37 checks passed through both the local API and HTTPS Replit preview, including registration, login, JWT expiry/revocation, validation, CRUD, sorting/pagination, and two-user isolation. HTTPS cookie security and same-origin checks passed; temporary test accounts were removed.
- API docs check: pass; the Task Manager OpenAPI/docs and Postman download work, and Task Manager paths remain out of the Shelfwise catalog docs.
- Shelfwise regression: its existing 24-check API suite passed; the disposable test product was removed.
- Preview review: unauthenticated home and sign-in screens were visually checked at desktop and mobile widths.
- Signed-in browser walkthrough: pass through the HTTPS Replit preview. Registered and signed in, created and edited a task, changed its status and due date, searched/filtered/sorted, confirmed refresh and sign-out/sign-in persistence, and tested both canceling and confirming deletion.
- Responsive browser review: workspace and task detail checked at desktop and 390px mobile widths. No page overflow or clipped status filters remained after the mobile layout adjustment.
- Temporary task records were deleted after verification. Clean screenshots are saved in `docs/task-manager/screenshots/`; the desktop workspace screenshots hide the temporary test email.

## Proposed quality improvements

These are not additional instructions quoted from the assignment PDF; they are scope recommendations for a stronger, usable demonstration.

- Responsive mobile and desktop layout.
- Task status and optional due date.
- Search, status filtering, bounded pagination, and task counts.
- Server-side field validation, understandable error responses, and useful empty/loading states.
- Hashed passwords, expiring JWTs in HttpOnly cookies, same-origin protections, and revocable sign-out.
- User-isolation checks with two temporary test accounts.
- API documentation, Postman collection, README, and demonstration guide.
- Distinctive, useful UI without generic AI-template styling, fake analytics, or nonfunctional controls.

## Manual acceptance walkthrough

The items below are still a useful live demonstration checklist; the automated API tests do not replace this browser walkthrough.

### Authentication

- [x] Register a new user with valid details.
- [ ] Duplicate registration is rejected without a server error.
- [ ] Invalid email and weak/invalid password input receive clear validation feedback.
- [x] Sign in with the new account.
- [x] Refresh the page; the session is restored without exposing a token to JavaScript.
- [x] Sign out and sign back in; the task remains available and the signed-out screen returns.
- [ ] Missing, invalid, expired, and revoked sessions cannot use protected task operations.

### Task operations

- [x] Create a task with a title and optional fields.
- [x] View the task in the list and by its detail route.
- [x] Edit the title/description and change each status.
- [x] Set and change the optional date-only due date.
- [ ] Clear the optional date-only due date.
- [x] Search, filter, and sort results without showing another user's records.
- [x] Confirm deletion; canceling preserves the task and confirming removes it.
- [x] Changes persist after reload and a fresh sign-in.
- [ ] Empty, no-match, loading, and server/database-error states remain understandable.

### Security and separation

- [ ] User B cannot list, retrieve, update, or delete User A's tasks by guessing or receiving a task ID.
- [ ] Client-supplied `ownerId` cannot change task ownership.
- [ ] Cross-origin mutation attempts are rejected.
- [ ] Passwords, cookies, JWTs, and MongoDB connection strings never appear in logs or API responses.
- [ ] Shelfwise product routes, authentication, docs, and existing catalog data behave as before.

### Submission preparation

- [ ] Setup instructions work from a clean checkout with user-configured secrets.
- [ ] API documentation and Postman examples cover authentication, task CRUD, validation, and unauthorized access.
- [ ] Any public export contains only reviewed source and safe placeholders; it does not expose private conversation files or existing local Git history.
- [x] Captured screenshots use only synthetic task data and show no credentials or private documents.
- [ ] LinkedIn draft accurately describes only verified work and mentions `@Syntecxhub`; the student publishes it.
- [ ] The student submits the finished work through the official form after checking the actual submission rules and cutoff.

## Submission requirements from the PDF

- Share internship status on LinkedIn and mention `@Syntecxhub`.
- Upload the entire source code to GitHub in a repository named `Syntecxhub_Project_Name`.
- Submit completed work through the official Submission Form within its stated timeframe.
- At least one of the three weekly projects is required; completing more is optional.

**Naming note:** The repository pattern above comes from the Week 3 PDF. Confirm the project/repository name with the student before creating or publishing anything.
