# Task Manager — Demo and Screenshot Guide

Use this guide after the API and web workflows are running. Create a fresh account using an email you control and a unique password; do not use internship, email, or production credentials in screenshots.

## Suggested walkthrough

1. Open the app and show the sign-in/register experience.
2. Register or sign in, then show the empty task workspace and its clear first-task prompt.
3. Create a task with a short title, description, status, and an optional due date.
4. Show that the task appears in the workspace and that the status summary changes.
5. Search for the task, filter by status, open its details, and edit the task.
6. Refresh the page and confirm the task remains. If useful, sign out and sign back in.
7. Show the confirmation before deleting the test task, then confirm its removal.
8. For the security explanation, describe the two-user isolation test; do not try to show or expose a JWT cookie.
9. Open `/api/task-manager/docs/` to show the separate Task Manager API documentation.

## Screenshot checklist

- Desktop workspace with synthetic task data — `screenshots/task-manager-workspace-desktop.png`.
- Mobile workspace with all four status filters visible and no horizontal page overflow — `screenshots/task-manager-workspace-mobile.png`.
- Sign-in page with blank credential fields — `screenshots/task-manager-sign-in.png`.
- Desktop and mobile task details showing status and due-date handling — `screenshots/task-manager-task-detail-desktop.png` and `screenshots/task-manager-task-detail-mobile.png`.
- Delete confirmation flow — `screenshots/task-manager-delete-confirmation.png`.
- Task Manager API docs page showing the auth and task endpoints — `screenshots/task-manager-api-docs.png`.
- Terminal output showing successful checks, with no environment output or secrets.

## Privacy checks before sharing

- Do not show passwords, browser cookies, JWTs, the Replit Secrets pane, MongoDB connection strings, private offer letters, or populated `.env` files.
- Use a temporary test account and remove its task data when finished.
- Confirm screenshots show the Task Manager API docs, not Shelfwise docs.
- Do not claim deployment, repository upload, or form submission until each step has actually happened.
