# REST API Reference

Base URL: `http://localhost:5000/api`

## Health & Settings
- `GET /api/health` — Returns backend status (`healthy` | `degraded`), MongoDB connection status, and provider configuration status (never exposes API keys).
- `GET /api/settings` — Returns active runtime provider settings and default execution budgets.
- `PATCH /api/settings` — Updates active `aiProvider` (`openai` | `gemini`), `aiModel`, `searchProvider` (`tavily` | `serper`), and budget limits.

## Research Runs
- `POST /api/research` — Starts a new research run. Body: `{ companyName: string, website?: string, country?: string, budgets?: {...} }`. Returns `201` with `{ runId, status, currentStage }`.
- `GET /api/research` — Lists previous runs and aggregate DB statistics (`totalRuns`, `totalCompleted`, `totalPartial`, `totalFailed`).
- `GET /api/research/:id` — Returns full `ResearchRun` document.
- `GET /api/research/:id/progress` — Returns current stage, usage metrics, candidates (if `NEEDS_DISAMBIGUATION`), and error/partial reasons.
- `GET /api/research/:id/events` — Server-Sent Events (SSE) stream of `ProgressEvent` objects.
- `GET /api/research/:id/report` — Returns `{ runId, companyName, reportStatus, markdown, structuredReport }`.
- `GET /api/research/:id/trace` — Returns `{ run, plan, traces, sources, claims, checkpoint }`.
- `POST /api/research/:id/select-candidate` — Body: `{ candidateId: string }`. Resolves disambiguation and resumes execution.
- `POST /api/research/:id/resume` — Resumes an interrupted, partial, or failed run from its last checkpoint.
- `POST /api/research/:id/cancel` — Cancels an active run and saves partial progress.
- `DELETE /api/research/:id` — Deletes a run and all associated records across all collections.

## Evaluation
- `GET /api/evaluation/results` — Returns persisted evaluation runs from `EvaluationResults`.
