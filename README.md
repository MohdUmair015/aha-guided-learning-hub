# Aha! — AI Learning Companion

**Live App:** https://aha-tutor-phi.vercel.app/  
**Backend API:** https://aha-tutor.onrender.com/  
**Repository:** https://github.com/MohdUmair015/aha-guided-learning-hub

## Project description

Aha! is an AI learning companion that guides learners through the supplied Binary Search exercise (`[3, 8, 12, 17, 23, 31, 38, 42, 56]`, target `31`) across an **Explore → Reason → Reflect** learning journey.

- **Explore & Concept Card**: An interactive Concept Card drawer with a visual **How the range changes** diagram (`midpoint`, `target is smaller`, `target is larger`, `target matches`) and a standalone **Ask Aha!** conversational tutor panel (right-side panel on desktop, full-height drawer on mobile) for conceptual, terminology, analogy, and calculation questions outside an active assessment.
- **Reason (Assessed Practice)**: Learners submit up to three attempts using either **Free-form answer** or the interactive **Trace builder** (which starts empty, never auto-computes or reveals answers, and serializes learner-entered steps into the submission pipeline), and can **Edit & Resubmit** previous attempts without erasing history.
- **Reflect (Enhanced Understanding Report)**: Completed runs automatically display the official understanding label, session statistics, an expanded **AI Mistake Analysis** (with short verbatim learner excerpts, what was understood correctly, specific gaps/mistakes, why they were incorrect, and how to think about the concept), learning progression, one personalized next step, and—when authorized—the worked solution table and animated dry run.
- **Hindi Translation & Themes**: Every AI tutor reply, Ask Aha! response, and personalized report explanation supports on-demand **Translate to Hindi / Show English** toggling via Gemini without consuming turns or hints. Light mode is the default for first-time visitors, with a persistent Warm Charcoal dark theme toggle.
- **My Learning Journal (Opt-In Local History)**: Learners can optionally enable device-local history in the header’s **My Learning Journal** drawer to save multiple Ask Aha! conversations (with cached Hindi translations, rename, and delete) and read-only completed Learning Reports. History is off by default, never uses a database or user accounts, never persists API keys or active server run IDs, and can be cleared or disabled at any time.

## Architecture

```mermaid
flowchart LR
  UI["React + TypeScript · Vite / TanStack Start on Vercel"] -->|Anonymous run ID and request ID| API["Express + TypeScript on Render"]
  API <--> RAM["Expiring in-memory runs"]
  API -->|Card, history and learner attempt| AI["Gemini Developer API · generateContent"]
  AI -->|Structured assessment| VALID["Zod and evidence checks"]
  VALID --> API
  API -->|Authoritative public snapshot| UI
```

The browser calls `GET /health`, `POST /api/runs`, `POST /api/runs/:runId/turn`, `POST /api/runs/:runId/translate`, `POST /api/ask`, and `POST /api/translate`. The private prompt, reference trace and evidence stay in the service. An authorized final snapshot contains the worked solution and evidence-grounded `analysis`. The browser validates snapshots with Zod, renders text through React, caches translations, and retries the original request ID after ambiguous network failures. [API contract](src/features/tutor/API_CONTRACT.md)

## Official requirement-to-implementation mapping

| Requirement                                                                                               | Implementation                                                                                                                                                                                              | Tests                                                                                                                                                         |
| --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Binary Search Concept Card & practice (`[3,8,12,17,23,31,38,42,56]`, target `31`)                         | [practice.tsx](src/features/tutor/practice.tsx), [concept-card.tsx](src/features/tutor/concept-card.tsx), [concept-diagram.tsx](src/features/tutor/concept-diagram.tsx), [lesson.ts](backend/src/lesson.ts) | [tutor.test.tsx](src/features/tutor/tutor.test.tsx), [studio.test.tsx](src/features/tutor/studio.test.tsx)                                                    |
| Generative AI primary tutor (Gemini 3.1 Flash-Lite, structured JSON)                                      | [provider.ts](backend/src/provider.ts), [assessment.ts](backend/src/assessment.ts)                                                                                                                          | [gemini.test.mjs](backend/test/gemini.test.mjs), [provider.test.mjs](backend/test/provider.test.mjs)                                                          |
| 3-turn limit, 2-hint limit, 1st-turn clarification (leaves 1 hint), redirect on empty/off-topic/injection | [runs.ts](backend/src/runs.ts), [assessment.ts](backend/src/assessment.ts)                                                                                                                                  | [runs.test.mjs](backend/test/runs.test.mjs)                                                                                                                   |
| Official labels (`Demonstrated Understanding`, `Developing`, `Getting Started`) + 1 next step             | [runs.ts](backend/src/runs.ts), [understanding.tsx](src/features/tutor/understanding.tsx)                                                                                                                   | [runs.test.mjs](backend/test/runs.test.mjs), [understanding.test.tsx](src/features/tutor/understanding.test.tsx)                                              |
| Interactive Trace builder, Edit & Resubmit, Animated dry run                                              | [trace-builder.tsx](src/features/tutor/trace-builder.tsx), [tutor-workspace.tsx](src/features/tutor/tutor-workspace.tsx), [understanding.tsx](src/features/tutor/understanding.tsx)                         | [studio.test.tsx](src/features/tutor/studio.test.tsx), [understanding.test.tsx](src/features/tutor/understanding.test.tsx)                                    |
| Standalone Ask Aha! tutor (isolated from active runs)                                                     | [ask-aha-panel.tsx](src/features/tutor/ask-aha-panel.tsx), [app.ts](backend/src/app.ts), [provider.ts](backend/src/provider.ts)                                                                             | [ask-aha-panel.test.tsx](src/features/tutor/ask-aha-panel.test.tsx), [http.test.mjs](backend/test/http.test.mjs)                                              |
| Hindi translation (non-turn-consuming, cached) & Enhanced Understanding Report                            | [runs.ts](backend/src/runs.ts), [provider.ts](backend/src/provider.ts), [understanding.tsx](src/features/tutor/understanding.tsx)                                                                           | [runs.test.mjs](backend/test/runs.test.mjs), [http.test.mjs](backend/test/http.test.mjs), [understanding.test.tsx](src/features/tutor/understanding.test.tsx) |
| Light default + Warm Charcoal dark theme                                                                  | [theme.ts](src/lib/theme.ts), [theme-toggle.tsx](src/components/theme-toggle.tsx), [styles.css](src/styles.css)                                                                                             | [theme-toggle.test.tsx](src/components/theme-toggle.test.tsx)                                                                                                 |

## Run locally

Use Node 24 and Bun. Install the frontend from the repository root with `bun install --frozen-lockfile`. Copy `.env.example` to `.env.local` and set `VITE_API_BASE_URL=http://localhost:3001`.

In a second terminal:

```sh
cd backend
npm ci
cp .env.example .env
# Fill in the server variables described below.
npm run dev
```

From the root, run `bun run dev --port 5173`. Open `http://localhost:5173`. The public workspace is at `/`. Choose **Begin Learning** to open the tutor. The active workspace keeps the array and target visible, with the five requirements under **What to include**, a light/dark theme toggle (defaulting to light mode for first-time visitors regardless of OS preference, with explicit choices persisted in `localStorage`), and the Concept Card (including an interactive range-narrowing diagram) in a drawer. Learners can switch between **Free-form answer** and **Trace builder** (retaining drafts in both) or **Edit** a prior message to revise and resubmit it as their next turn (cancelling consumes no turn and makes no AI call). When the backend authorizes the solution, the completed view shows the worked table, an opt-in animated dry run, the **Your run at a glance** recap, and the personalized next step. **Start New Run** returns to the active workspace with a fresh session. Local development also supports `/?preview=states` for clearly marked synthetic layouts. The production build removes the fixture module.

| Variable            | Where                   | Value                                                                                                                      |
| ------------------- | ----------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `VITE_API_BASE_URL` | Frontend, at build time | Public HTTPS origin of the Render service, or `http://localhost:3001` locally                                              |
| `GEMINI_API_KEY`    | Backend secret          | Gemini Developer API key for your free-tier Google AI Studio project                                                       |
| `AI_MODEL`          | Backend                 | `gemini-3.1-flash-lite`, or another supported Gemini model available on your project’s free tier                           |
| `ALLOWED_ORIGINS`   | Backend                 | Comma-separated exact frontend origins, including scheme, without trailing slashes. For local use, `http://localhost:5173` |
| `PORT`              | Backend                 | Render supplies this. Defaults to `3001` locally                                                                           |

Render calls Google’s native `generateContent` endpoint over HTTPS using the `x-goog-api-key` header. It sends a private system instruction, a separate learner-data message and the assessment JSON schema. It reads the completed candidate’s text, discards thought parts and validates the assessment locally. Existing Lovable deployments may continue using `LOVABLE_API_KEY` and their gateway model ID. A configured `GEMINI_API_KEY` always selects Google, including when both keys exist. Retries stay with the selected provider. [Gemini API reference](https://ai.google.dev/api/generate-content)

## Tutoring and assessment

The private system prompt supplies the card, marking key, misconception and beginner categories (`foundations`, `linear`, `bounds`, `midpoint`, `indexValue`, `half`, `update`, `offByOne`, `iterations`, `count`, `answerOnly`), hint progression, neutral wording and disclosure limits. A separate JSON message carries the learner’s history, current attempt and permitted actions. The model extracts the learner’s boundaries, middle indices and values, updates, result and count. It identifies contradictions, cites short verbatim evidence and drafts a brief concept-grounded explanation followed by a targeted Socratic question. Complete beginners and learners asking conceptual, terminology, or calculation questions receive foundational or procedural guidance rather than questions about later iterations. Missing facts remain unknown. Prior attempts can supply context for a correction. An index alone is insufficient. The exercise does not require a complexity analysis.

The service checks the structured response, evidence, action and hint wording before committing a turn. Clarifications and redirects use fixed, clue-free wording. Hint validation (`safeHint`) permits natural plain-English multi-sentence explanations ending in `?` while rejecting digits, worked number words, unrelated text, code/URLs and exact repetitions. An invalid assessment gets one correction attempt. An otherwise valid diagnosis with a repeatedly unsafe hint uses a reviewed question for that diagnosis. Unusable assessments produce a retryable error and leave the run untouched.

| Learner action                                                        | Server response                                                                                 |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Complete trace                                                        | End immediately. **Demonstrated Understanding** before a hint, **Developing** after a hint      |
| Ambiguous first attempt                                               | One optional neutral clarification. One hint remains for the entire run                         |
| Partial trace, incorrect reasoning or request for help                | A targeted hint on turns one or two. The second hint adds a concrete procedure                  |
| Empty, unrelated or instruction-overriding message                    | A brief redirect. The turn counts and the hint count stays unchanged                            |
| Show Solution control or a plain request such as “Show me the answer” | Consume the turn, authorize the trace and finish with **Getting Started**                       |
| Unsuccessful third turn                                               | Authorize the trace and finish with **Getting Started**, including a redirect for invalid input |

The summary uses observed reasoning and gives one recommendation. When no gap was observed, it suggests tracing an absent target. A fresh run gets a new ID, history and assessment. Replays return the original snapshot, and overlapping distinct submissions receive HTTP 409.

## Failure handling and privacy

Each submission allows at most two provider calls. A Gemini call has an 18-second deadline. The legacy gateway deadline is 12 seconds. Temporary transport failures, timeouts and service errors can trigger the deterministic emergency reader. Quota exhaustion triggers it immediately. The UI marks each affected response and the run summary. The emergency reader recognises common labelled traces and numeric tables and has narrower language coverage than the model. Missing credentials prevent startup. Authentication or model configuration errors and repeatedly malformed responses surface as errors.

One process holds up to 1,000 runs for 30 minutes of inactivity. A restart or service sleep can discard runs. Keep a single backend instance. The service accepts up to 4,000 UTF-16 code units per learner message and 32 KiB per JSON body. It limits API traffic to 24 requests per client and 180 total per minute. Run IDs are random bearer capabilities. No account, database or student profile is used. The app sends learner text to the selected AI provider for assessment. Application logs omit learner text and credentials. Google’s free-tier terms apply to data sent to Gemini. Use only practice answers and keep personal information out of submissions. [Gemini API terms](https://ai.google.dev/gemini-api/terms) Input filtering, evidence checks and constrained output reduce injection and disclosure risk; semantic grading can still make mistakes.

## Verification

```sh
# Repository root
npm test -- --run
npx tsc --noEmit
npm run lint
npm run build
# Backend
cd backend
npm test
npm run build
```

The automated suites cover **108+ tests** (69 backend + 39 frontend) exercising tutor decisions, greeting/beginner handling, stable retries, cross-origin requests, provider failures, validation, Hindi translation, Ask Aha! isolation, Understanding Report analysis, and the authorized walkthrough. Provider responses in unit suites are mocked.

### Test live Gemini

1. In Google AI Studio, select your project, confirm it has free-tier access and create a Gemini API key. Google lists standard input and output for `gemini-3.1-flash-lite` as free on the Free Tier. Model access and rate limits depend on your project. [AI Studio keys](https://aistudio.google.com/apikey) · [Model capabilities](https://ai.google.dev/gemini-api/docs/models/gemini-3.1-flash-lite) · [Free-tier pricing](https://ai.google.dev/gemini-api/docs/pricing#gemini-3.1-flash-lite)
2. From the repository root run `cd backend`, then `npm ci`. On first setup, copy `.env.example` to `.env`. Edit the gitignored file locally to set `GEMINI_API_KEY` to your key and `AI_MODEL=gemini-3.1-flash-lite`. An existing backend environment with those variables also works.
3. Run `npm run smoke:gemini` from `backend`. This exercises the same provider, grading and session code used by Render. It runs five fresh scenarios covering the organizer’s three samples, an equivalent table and an off-topic request. Expect a zero exit status and the live-provider success message. A missing key exits with code 2 before any request. A quota fallback, incorrect grading, or invalid provider output fails the check. The command explicitly requires Google even if a legacy key is present.
4. To check the UI locally, run `npm start` in that backend terminal after the smoke build. From the root in another terminal, run `bun run dev --port 5173` with `VITE_API_BASE_URL=http://localhost:3001` in `.env.local`. Submit the partial trace, then a complete correction. Check for a targeted hint, the **Developing** summary and no fallback notice.

## Deployment

1. Commit the implementation and push a new commit to the branch both hosts will build. Select that branch in each host. Create a **Render Free Web Service** using [render.yaml](render.yaml) or enter the settings below. In Render’s Environment settings, set `GEMINI_API_KEY` as a secret, `AI_MODEL=gemini-3.1-flash-lite` and `ALLOWED_ORIGINS` to the exact Vercel HTTPS origin. For a first deployment before the frontend URL is assigned, use your local development origin temporarily. The service listens on `0.0.0.0:$PORT`. Confirm its public `/health` returns `{"status":"ok"}`.
2. Import the same repository into **Vercel Hobby**. Set the Render URL in `VITE_API_BASE_URL` before building. Add the resulting exact Vercel origin to Render’s `ALLOWED_ORIGINS`. Preview deployments need their own explicitly allowed origins.
3. Open the public root in a clean browser, choose **Begin Learning**, and submit a partial trace, then a corrected trace. Start a fresh run and verify Show Solution. Confirm a genuine model response before the judging demo. The browser allows 75 seconds per request for a sleeping Render service and retains the draft for retry.

| Setting        | Render                                  | Vercel                                                                                      |
| -------------- | --------------------------------------- | ------------------------------------------------------------------------------------------- |
| Root           | `backend`                               | Repository root (`.`)                                                                       |
| Runtime        | Node 24, one instance                   | Node 24, TanStack Start                                                                     |
| Install        | Included in build                       | `bun install --frozen-lockfile`                                                             |
| Build          | `npm ci --include=dev && npm run build` | `bun run build`                                                                             |
| Start / output | `npm start`, health path `/health`      | Framework default output, no start command or output override. Nitro emits `.vercel/output` |

Live deployment requires the participant’s hosting accounts, Gemini project access and verified no-cost usage. Render’s free service can sleep. [Render Free](https://render.com/docs/free) · [Vercel deployment](https://vercel.com/changelog/you-can-now-deploy-lovable-apps-to-vercel)

## Repository history

The parentless root commit `5f535ad` is attributed to Lovable as both author and committer on December 1, 2026 at 14:59:15 IST. Its subject identifies a TanStack Start template. It adds 77 starter files, including shared UI components, framework tooling and a placeholder home page. The first commit that adds `src/features/tutor` is `f1d140b` on December 5 at 10:25:20 IST. This establishes the origin of the earlier timestamp. The competition’s rules about templates and the event window remain an eligibility question for the organizers. [Template commit](https://github.com/MohdUmair015/aha-guided-learning-hub/commit/5f535adc1f898fea1b0f7fd2c4d0865b87566f40) · [First tutor workspace commit](https://github.com/MohdUmair015/aha-guided-learning-hub/commit/f1d140bbf5db2e28602a065a6cf7d5a4e40928b6)
