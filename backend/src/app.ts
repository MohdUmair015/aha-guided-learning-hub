import express, { type ErrorRequestHandler } from "express";
import { z } from "zod";
import { isInjection } from "./assessment.js";
import { redirect } from "./lesson.js";
import { Runs, HttpError } from "./runs.js";
import { ProviderError, type AskTutor, type Translate } from "./provider.js";
const requestId = z.string().uuid();
const askBody = z.strictObject({
  runId: z.string().uuid().optional(),
  history: z
    .array(
      z.strictObject({
        role: z.enum(["learner", "tutor"]),
        content: z.string().min(1).max(2000),
      }),
    )
    .max(10),
  message: z.string().trim().min(1).max(2000),
});
const translateTextBody = z.strictObject({
  text: z.string().trim().min(1).max(2000),
  language: z.literal("hi"),
});
const translateBody = z.strictObject({
  messageId: z.string().min(1).max(64),
  language: z.literal("hi"),
});
const turnBody = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("attempt"), message: z.string().max(4000), requestId }),
  z.strictObject({ action: z.literal("solution"), requestId }),
]);
export function createApp(
  runs: Runs,
  origins: string[],
  renderProxy = false,
  askTutor?: AskTutor,
  translateText?: Translate,
) {
  const app = express();
  app.disable("x-powered-by");
  if (renderProxy) app.set("trust proxy", 1);
  app.use((req, res, next) => {
    res.set({ "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
    res.vary("Origin");
    const origin = req.headers.origin;
    if (origin && !origins.includes(origin)) {
      res.sendStatus(403);
      return;
    }
    if (origin)
      res.set({
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
      });
    if (req.method === "OPTIONS") {
      res.sendStatus(204);
      return;
    }
    next();
  });
  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });
  // Fixed windows bound both upstream work and the number of IP entries held in RAM.
  let until = 0,
    total = 0;
  const clients = new Map<string, number>();
  app.use(
    "/api",
    (req, res, next) => {
      if (Date.now() >= until) {
        until = Date.now() + 60000;
        total = 0;
        clients.clear();
      }
      const ip = req.ip ?? "local",
        count = clients.get(ip) ?? 0;
      if (count >= 24 || total >= 180) {
        res
          .set("Retry-After", String(Math.ceil((until - Date.now()) / 1000)))
          .status(429)
          .json({ error: "Please retry in a minute." });
        return;
      }
      clients.set(ip, count + 1);
      total++;
      next();
    },
    express.json({ limit: "32kb", inflate: false }),
  );
  app.post("/api/runs", (req, res) => {
    const body = z.strictObject({ requestId }).parse(req.body);
    res.json(runs.create(body.requestId));
  });
  app.post("/api/runs/:id/turn", async (req, res) => {
    res.json(await runs.turn(z.string().uuid().parse(req.params.id), turnBody.parse(req.body)));
  });
  app.post("/api/runs/:id/translate", async (req, res) => {
    const body = translateBody.parse(req.body);
    res.json(
      await runs.translateMessage(
        z.string().uuid().parse(req.params.id),
        body.messageId,
        body.language,
      ),
    );
  });
  app.post("/api/ask", async (req, res) => {
    const body = askBody.parse(req.body);
    if (body.runId && runs.isInProgress(body.runId)) {
      throw new HttpError(
        409,
        "Independent Ask Aha! is paused while an assessed run is in progress.",
      );
    }
    if (isInjection(body.message)) {
      res.json({ reply: redirect });
      return;
    }
    if (!askTutor) throw new ProviderError("Ask Aha! is temporarily unavailable.");
    const reply = await askTutor({ history: body.history, message: body.message });
    res.json({ reply });
  });
  app.post("/api/translate", async (req, res) => {
    const body = translateTextBody.parse(req.body);
    if (isInjection(body.text)) {
      throw new HttpError(400, "Invalid translation text.");
    }
    if (!translateText) throw new ProviderError("Translation service is unavailable.");
    const translation = await translateText(body.text);
    res.json({ language: body.language, translation });
  });
  const errors: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof HttpError) res.status(err.status).json({ error: err.message });
    else if (err instanceof ProviderError) res.status(502).json({ error: err.message });
    else if (err instanceof z.ZodError || err.status === 400)
      res.status(400).json({ error: "Invalid request." });
    else if (err.status === 413 || err.status === 415)
      res.status(err.status).json({ error: "Unsupported request body." });
    else res.status(500).json({ error: "The tutor could not complete this request." });
  };
  app.use(errors);
  return app;
}
