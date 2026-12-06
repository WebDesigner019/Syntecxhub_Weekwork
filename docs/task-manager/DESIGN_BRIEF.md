# Task Manager — Frontend Design Brief

## Product identity

A personal workbench for an intern moving through weekly assignments and everyday tasks. It should help a real person feel oriented and capable: there is a next step, progress is visible, and saved work is safe.

## Design intent

The user explicitly asked us to avoid a generic, AI-generated-looking interface. Treat the UI as a designed product, not a component gallery or a default dashboard scaffold. Make choices that fit a focused personal task tool; give the product its own recognizable visual character without copying any reference product.

This is a learning project with real working sessions, not a marketing mockup. Prefer useful information, specific language, coherent behavior, and a few intentional details over ornamental “fluff.”

## Creative constraints

- Do not use emojis anywhere in the UI.
- Do not use generic AI-product motifs: gradient blobs, glowing glass panels, robot/sparkle symbols, made-up AI copy, or vague slogans. Restrained translucent surfaces are allowed when they clarify hierarchy or separate related content; keep text contrast high and avoid decorative blur or glow for its own sake.
- Do not reproduce Jira, Trello, or Todoist branding, names, logos, or screen layouts.
- Do not use placeholder tasks, invented user activity, fake metrics, or charts unsupported by real data.
- Do not render controls that appear interactive but do nothing.
- Do not add product features beyond the PRD.
- Keep sign-in, registration, empty, loading, error, and confirmation states as considered as the main task view.
- Make task creation, editing, completion, and deletion feel direct and understandable.
- Keep keyboard focus visible, labels explicit, text readable, and interactions usable at narrow mobile widths.
- Use animation only when it reinforces a state change or provides useful feedback; respect reduced-motion preferences.

## Functional product surface

- `/` — signed-in user's task workspace; if signed out, offer registration/sign-in.
- `/sign-in` — restore a user's own session.
- `/register` — create an account.
- `/tasks/:id` — view a task belonging to the signed-in user.

All screens must use the real API and its loading/error/empty responses. Auth state should survive reload using the server-managed HttpOnly cookie. It must not survive sign-out in browser caches.

## Data the interface may display or edit

- **Task:** id, title, optional description, status (`todo`, `in_progress`, `completed`), optional date-only due date, createdAt, updatedAt.
- **Task summary:** totals for all tasks and per status, scoped to the signed-in user.
- **Session user:** id and normalized email only; never password hashes, JWTs, or session secrets.

## References

Use Jira for the idea of explicit progress states, Trello for scan-friendly task progress, and Todoist for approachable personal task capture. These are product references, not a template to trace or copy.

The public welcome page may take broad cues from 21st.dev's marketing layout: concise navigation, a confident centered headline, clear account actions, and a prominent product preview. Keep Weekwork's own name, copy, and task scope; do not reproduce 21st.dev branding or text. The preview must remain an honest empty state, never fabricated task data or metrics.

The user prefers the layered blue-cyan atmosphere over a plain white backdrop, refined with more depth and restrained texture. Use the supplied blue check-mark W logo throughout the site and as a cropped favicon; do not use the earlier improvised W badge. Keep the original weekly-flow illustration; avoid purple, oval rings, or a pattern strong enough to compete with the content.

## Quality bar

Someone should be able to identify what the app is for, create their first task, and understand its state without a tutorial. The interface should look intentional and specific even in the empty state. Every visible element must either communicate useful information or support an actual workflow.
