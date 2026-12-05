import { test } from "node:test";
import assert from "node:assert/strict";
import { configuredEvaluator, geminiEvaluator, ProviderError } from "../dist/provider.js";
import { emptyAssessment } from "../dist/assessment.js";
import { Runs } from "../dist/runs.js";
import { randomUUID } from "node:crypto";
import { partial } from "./fixtures.mjs";

const context = { history: [], turn: 1, hints: 0, clarificationAllowed: true, message: partial };
const hint = {
  ...emptyAssessment(),
  gap: "iterations",
  evidence: [partial],
  action: "hint",
  message: "Which range remains after your first comparison?",
};
function reply(value = hint) {
  return Response.json({
    candidates: [
      {
        finishReason: "STOP",
        content: {
          parts: [{ thought: true, text: "Private reasoning" }, { text: JSON.stringify(value) }],
        },
      },
    ],
  });
}

test("configured Gemini transport uses Google's endpoint, header key and native structured schema", async (t) => {
  let calls = 0;
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls++;
    assert.equal(
      url,
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-test:generateContent",
    );
    assert.equal(options.headers["x-goog-api-key"], "test-key");
    assert.equal(options.headers.Authorization, undefined);
    const body = JSON.parse(options.body);
    assert.ok(body.systemInstruction.parts[0].text.includes("Private marking key"));
    assert.equal(body.systemInstruction.parts[0].text.includes(partial), false);
    assert.equal(body.contents[0].role, "user");
    assert.deepEqual(JSON.parse(body.contents[0].parts[0].text).message, partial);
    assert.equal(body.generationConfig.responseMimeType, "application/json");
    assert.equal(body.generationConfig.responseJsonSchema.additionalProperties, false);
    assert.ok(body.generationConfig.responseJsonSchema.required.includes("evidence"));
    assert.equal(options.signal.aborted, false);
    return reply();
  });
  const evaluate = configuredEvaluator({
    GEMINI_API_KEY: "test-key",
    AI_MODEL: "models/gemini-test",
    LOVABLE_API_KEY: "legacy",
  });
  const runs = new Runs(evaluate);
  const { runId } = runs.create(randomUUID());
  const run = await runs.turn(runId, {
    action: "attempt",
    message: partial,
    requestId: randomUUID(),
  });
  assert.equal(calls, 1);
  assert.equal(run.fallbackUsed, false);
  assert.equal(run.hintsUsed, 1);
  assert.equal(run.messages.at(-1).content, hint.message);
  for (const secret of ["Private reasoning", "Private marking key", "test-key", '"evidence"'])
    assert.equal(JSON.stringify(run).includes(secret), false);
});
test("legacy-only configurations still select Lovable", async (t) => {
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "https://ai.gateway.lovable.dev/v1/chat/completions");
    assert.equal(options.headers.Authorization, "Bearer legacy");
    return Response.json({ choices: [{ message: { content: JSON.stringify(hint) } }] });
  });
  assert.equal(
    (await configuredEvaluator({ LOVABLE_API_KEY: "legacy", AI_MODEL: "legacy-model" })(context))
      .fallback,
    false,
  );
});
test("invalid Gemini credentials or model configuration cannot silently select another provider", async () => {
  assert.throws(() => configuredEvaluator({ AI_MODEL: "gemini-test" }), ProviderError);
  assert.throws(
    () =>
      configuredEvaluator({
        GEMINI_API_KEY: "test",
        LOVABLE_API_KEY: "legacy",
        AI_MODEL: "../../bad",
      }),
    ProviderError,
  );
  assert.throws(() => configuredEvaluator({ GEMINI_API_KEY: "test" }), ProviderError);
  for (const status of [400, 401, 403, 404]) {
    let calls = 0;
    await assert.rejects(
      geminiEvaluator("test", "gemini-test", async () => {
        calls++;
        return new Response("", { status });
      })(context),
      ProviderError,
    );
    assert.equal(calls, 1);
  }
});
test("Gemini quota exhaustion is labelled and transient failures get one retry", async () => {
  for (const [status, expected] of [
    [429, 1],
    [503, 2],
  ]) {
    let calls = 0;
    const evaluate = geminiEvaluator("test", "gemini-test", async () => {
      calls++;
      return new Response("", { status });
    });
    const runs = new Runs(evaluate);
    const { runId } = runs.create(randomUUID());
    const run = await runs.turn(runId, {
      action: "attempt",
      message: partial,
      requestId: randomUUID(),
    });
    assert.equal(run.fallbackUsed, true);
    assert.equal(run.messages.at(-1).fallback, true);
    assert.equal(calls, expected);
    assert.equal(run.turnsUsed, 1);
  }
});
test("safety-blocked Gemini responses do not trigger emergency grading", async () => {
  for (const body of [
    { promptFeedback: { blockReason: "SAFETY" } },
    { candidates: [{ finishReason: "SAFETY" }] },
  ]) {
    let calls = 0;
    await assert.rejects(
      geminiEvaluator("test", "gemini-test", async () => {
        calls++;
        return Response.json(body);
      })(context),
      ProviderError,
    );
    assert.equal(calls, 1);
  }
});
test("truncated output, invalid facts and leaked hints receive bounded correction on Gemini", async () => {
  for (const original of [
    Response.json({ candidates: [{ finishReason: "MAX_TOKENS" }] }),
    reply({ ...hint, evidence: ["invented"] }),
    reply({ ...hint, message: "The final index is five." }),
  ]) {
    let calls = 0;
    const evaluate = geminiEvaluator("test", "gemini-test", async () =>
      calls++ === 0 ? original : reply(),
    );
    const r = await evaluate(context);
    assert.equal(calls, 2);
    assert.equal(r.fallback, false);
    assert.equal(r.assessment.message, hint.message);
  }
});

test("Gemini configuration failures log only safe fields and leave a retryable turn", async (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  for (const [code, status, category, message, reason] of [
    [
      400,
      "FAILED_PRECONDITION",
      "unsupported_location",
      "User location is not supported for the API use.",
    ],
    [400, "INVALID_ARGUMENT", "invalid_credentials", "", "API_KEY_INVALID"],
    [404, "NOT_FOUND", "model_unavailable", "Model not found."],
    [
      403,
      "PERMISSION_DENIED",
      "project_restrictions",
      "The Gemini API free tier is not available for this project.",
    ],
    [402, "FAILED_PRECONDITION", "project_restrictions", "Billing is disabled."],
    [400, "INVALID_ARGUMENT", "invalid_request_configuration", "Unknown generationConfig field."],
  ]) {
    let calls = 0;
    const response = Response.json(
      {
        error: {
          code,
          status,
          message: message + " private-learner-text",
          details: [
            {
              "@type": "type.googleapis.com/google.rpc.ErrorInfo",
              reason,
              metadata: { key: "test-secret" },
            },
          ],
        },
      },
      { status: code },
    );
    const evaluate = geminiEvaluator("test-secret", "gemini-test", async () =>
      calls++ === 0 ? response : reply(),
    );
    const runs = new Runs(evaluate);
    const { runId } = runs.create(randomUUID());
    const input = { action: "attempt", message: partial, requestId: randomUUID() };
    await assert.rejects(runs.turn(runId, input), ProviderError);
    assert.equal(calls, 1);
    const log = warn.mock.calls.at(-1).arguments;
    assert.equal(log.length, 1);
    assert.deepEqual(JSON.parse(log[0]), {
      event: "gemini_http_error",
      httpStatus: code,
      providerCode: code,
      providerStatus: status,
      category,
    });
    const retried = await runs.turn(runId, input);
    assert.equal(retried.turnsUsed, 1);
    assert.equal(retried.fallbackUsed, false);
  }
});

test("Gemini diagnostics tolerate unparseable bodies and suppress arbitrary upstream status strings", async (t) => {
  const warn = t.mock.method(console, "warn", () => {});
  for (const response of [
    new Response("<html>private response</html>", { status: 400 }),
    Response.json(
      { error: { code: "secret", status: "PRIVATE_RESPONSE", details: { private: "value" } } },
      { status: 400 },
    ),
  ]) {
    await assert.rejects(
      geminiEvaluator("key", "gemini-test", async () => response)(context),
      ProviderError,
    );
    assert.deepEqual(JSON.parse(warn.mock.calls.at(-1).arguments[0]), {
      event: "gemini_http_error",
      httpStatus: 400,
      providerCode: null,
      providerStatus: null,
      category: "invalid_request_configuration",
    });
  }
});
