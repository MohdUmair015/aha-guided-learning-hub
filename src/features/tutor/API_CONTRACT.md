# External tutor integration

Set the public `VITE_API_BASE_URL` before building. The TanStack Start/Vite app builds for Vercel and talks to the Express service in `backend/` on Render. Request IDs must be UUIDs. Attempt messages may contain up to 4,000 UTF-16 code units.

## Requests

- `GET /health`: 2xx with `{ "status": "ok" }`.
- `POST /api/runs`: `{ "requestId": "uuid" }`, returns a complete `RunState`.
- `POST /api/runs/:runId/turn`: `{ "action": "attempt", "message": "", "requestId": "uuid" }` or `{ "action": "solution", "requestId": "uuid" }`, returns a complete `RunState`.
- `POST /api/runs/:runId/translate`: `{ "messageId": "string", "language": "hi" }`, returns `{ "messageId": "string", "language": "hi", "translation": "string" }`. Cached per run; never modifies turn or hint counters.
- `POST /api/ask`: `{ "runId"?: "uuid", "history": [{ "role": "learner" | "tutor", "content": "string" }], "message": "string" }`, returns `{ "reply": "string" }`. Returns `409` if `runId` is an active in-progress run (`turnsUsed > 0`); redirects prompt injections without calling the model.
- `POST /api/translate`: `{ "text": "string", "language": "hi" }`, returns `{ "language": "hi", "translation": "string" }` for Ask Aha! replies and Understanding Report explanations.

Error codes: `400` invalid body/parameters, `403` disallowed CORS origin, `404` unknown tutor message, `409` concurrent/completed run conflict or active-run Ask Aha! block, `410` expired/unknown run, `413`/`415` payload too large/unsupported, `429` rate limit exceeded, `502` upstream provider/validation failure, `503` run capacity reached.

Empty messages are intentionally submitted. The backend MUST deduplicate `requestId` per operation/run and return the original result on retry. Configure CORS for the frontend origin and allow Content-Type. Treat anonymous run IDs as unguessable capabilities. Do not include reference solution text in messages or structured data unless the solution is authorized.

## Responses

See `types.ts` for the exact interfaces and validation. Return a full snapshot, not a delta:

- `runId`, `status` (`active` or `completed`)
- `turnsUsed` (0–3), `hintsUsed` (0–2), `hintsRemaining`, `clarificationUsed`
- `messages`: ordered `{ id, role: "tutor" | "learner", content, action?, fallback? }`
- `permittedActions`: `{ submitAttempt, showSolution }`
- `fallbackUsed`: whether any turn used the emergency reader
- `solutionAuthorized`: boolean
- Completed run `summary`: `{ label, explanation, nextStep }`; exactly one next-step string, one of the three defined labels.
- Completed run `analysis` (optional): `{ understood: string[], attempts: [{ attemptNumber, status, evidence, understood?, findings: [{ issue, whyIncorrect, howToThink? }] }], progression: string }`.
- Authorized `solution`: `{ iterations: [{ low, high, mid, value, decision }], finalIndex, inspectedCount }`.

The backend evaluates correctness; partial correctness remains incorrect. It consumes every learner submission including empty, off-topic, and injection-style messages; redirects do not use hints. It allows three turns, two hints, and at most one first-turn clarification. When clarification is used, only one hint remains available in the entire run. Correct answers complete immediately; explicit solution actions consume the current turn and complete; unsuccessful third turns complete with the authorized reference solution. Final labels are based on evidence, not scores: correct without hints = Demonstrated Understanding; correct after hints = Developing; worked solution required = Getting Started. No further actions are permitted after completion. Include complete conversation history so clarification timing can be validated. Counters remain historical after completion.

The UI does not manufacture these transitions. Missing configuration and failed requests retain the learner draft and do not change counters. A retry repeats the exact operation and request ID. A new run resets all local conversation and assessment state and requests a fresh run.

## Visual states

The workspace includes neutral welcome, pending connection, pending turn, learner and tutor messages, clarification/hint/redirect messages, errors with retry, solution confirmation, all three summary labels, authorized solution table, and new-run reset. No simulated tutor response ships in the application.

## Development-only fixtures

In the local development server, open `/?preview=states` to inspect conversation, clarification, hint, redirect, connecting, thinking, connection error, all three final labels, and authorized solution layout. A conspicuous development notice identifies synthetic display data. Controls do not simulate learning or evaluate responses. Solution table previews contain no iteration data and use explicitly identified dummy totals, not the reference answer. Production builds eliminate the DEV-gated import; the normal application always uses the API client.
