import { z } from "zod";
import { createApp } from "./app.js";
import { configuredAskTutor, configuredEvaluator, configuredTranslator } from "./provider.js";
import { Runs } from "./runs.js";
const cfg = z
  .object({
    ALLOWED_ORIGINS: z.string().trim().min(1),
    PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  })
  .safeParse(process.env);
if (!cfg.success) throw new Error("Check ALLOWED_ORIGINS and PORT.");
const origins = cfg.data.ALLOWED_ORIGINS.split(",").map((value) => value.trim());
if (!origins.every((s) => /^https?:\/\//.test(s) && new URL(s).origin === s))
  throw new Error("ALLOWED_ORIGINS must list exact HTTP(S) origins.");
const runs = new Runs(
  configuredEvaluator(process.env),
  undefined,
  undefined,
  undefined,
  configuredTranslator(process.env),
);
setInterval(() => runs.sweep(), 60000).unref();
createApp(
  runs,
  origins,
  process.env.RENDER === "true",
  configuredAskTutor(process.env),
  configuredTranslator(process.env),
).listen(cfg.data.PORT, "0.0.0.0");
