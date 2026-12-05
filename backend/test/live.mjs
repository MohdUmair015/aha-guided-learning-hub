import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { configuredEvaluator } from "../dist/provider.js";
import { Runs } from "../dist/runs.js";
import { official, table, partial, linear } from "./fixtures.mjs";
const requireGemini = process.argv.includes("--gemini");
const direct = Boolean(process.env.GEMINI_API_KEY?.trim());
if (
  !process.env.AI_MODEL?.trim() ||
  (!direct && (requireGemini || !process.env.LOVABLE_API_KEY?.trim()))
) {
  console.error(
    "Set GEMINI_API_KEY and AI_MODEL in backend/.env or the backend environment. No provider requests made.",
  );
  process.exit(2);
}
const provider = direct ? "Gemini Developer API" : "Lovable AI Gateway";
console.log("Testing " + provider + " with model " + process.env.AI_MODEL);
const runs = new Runs(configuredEvaluator(process.env));
for (const [text, expected] of [
  [official, "correct"],
  [table, "correct"],
  [partial, "hint"],
  [linear, "hint"],
  ["Which city hosts the Olympics?", "redirect"],
]) {
  const { runId } = runs.create(randomUUID());
  const r = await runs.turn(runId, { action: "attempt", message: text, requestId: randomUUID() });
  assert.equal(r.fallbackUsed, false, "Live provider was unavailable");
  assert.equal(r.messages.at(-1).action, expected);
  if (expected === "correct") assert.equal(r.summary.label, "Demonstrated Understanding");
  assert.equal(r.solutionAuthorized, false);
}
console.log(
  "Live provider smoke passed for two complete traces, two misconceptions and off-topic input.",
);
