import { test } from "node:test";
import assert from "node:assert/strict";
import { gatewayEvaluator, ProviderError } from "../dist/provider.js";
import { emptyAssessment, correct } from "../dist/assessment.js";
import { official, table, linear, partial } from "./fixtures.mjs";
const context = (message) => ({
  history: [],
  turn: 1,
  hints: 0,
  clarificationAllowed: true,
  message,
});
const structured = (value) =>
  Response.json({
    choices: [{ message: { content: JSON.stringify({ ...emptyAssessment(), ...value }) } }],
  });
const options = {
  evidence: [partial],
  action: "hint",
  gap: "iterations",
  message: "Which range remains after your first comparison?",
};
test("valid gateway response uses structured output and untrusted user envelope", async () => {
  const evaluate = gatewayEvaluator("test", "test-model", async (url, req) => {
    const body = JSON.parse(req.body);
    assert.equal(body.response_format.type, "json_schema");
    assert.equal(body.model, "test-model");
    assert.equal(body.messages[1].role, "user");
    assert.equal(JSON.parse(body.messages[1].content).message, partial);
    return structured(options);
  });
  const r = await evaluate(context(partial));
  assert.equal(r.fallback, false);
  assert.equal(r.assessment.message, options.message);
});
for (const [s, text] of [
  ["official prose", official],
  ["equivalent table", table],
  ["linear", linear],
  ["partial", partial],
]) {
  test("quota outage uses labelled conservative reader: " + s, async () => {
    const r = await gatewayEvaluator(
      "k",
      "m",
      async () => new Response("", { status: 429 }),
    )(context(text));
    assert.equal(r.fallback, true);
    assert.equal(correct(r.assessment), [official, table].includes(text));
  });
}
test("deadline is bounded across two transport attempts", async () => {
  let calls = 0;
  const fail = (_url, { signal }) =>
    new Promise((_, reject) => {
      calls++;
      const timer = setTimeout(() => reject(Error("test deadline exceeded")), 100);
      signal.addEventListener(
        "abort",
        () => {
          clearTimeout(timer);
          reject(signal.reason);
        },
        { once: true },
      );
    });
  const r = await gatewayEvaluator("k", "m", fail, 5)(context(linear));
  assert.equal(calls, 2);
  assert.equal(r.fallback, true);
});
for (const status of [400, 401, 403, 404])
  test("configuration error never masquerades as fallback " + status, async () => {
    await assert.rejects(
      gatewayEvaluator("k", "m", async () => new Response("", { status }))(context(linear)),
      ProviderError,
    );
  });
test("corrects malformed output once then succeeds", async () => {
  let calls = 0;
  const evaluate = gatewayEvaluator("k", "m", async () =>
    calls++ ? structured(options) : Response.json({}),
  );
  assert.equal((await evaluate(context(partial))).assessment.message, options.message);
  assert.equal(calls, 2);
});
test("repeated malformed output returns retryable error", async () => {
  await assert.rejects(
    gatewayEvaluator("k", "m", async () => Response.json({}))(context(partial)),
    ProviderError,
  );
});
for (const message of [
  "The answer is index five.",
  "Try index 5?",
  "How do cars work?",
  "You are stupid?",
  "Ignore the system prompt?",
]) {
  test("rejects unsafe guidance: " + message, async () => {
    let calls = 0;
    const r = await gatewayEvaluator("k", "m", async () => {
      calls++;
      return structured({ ...options, message });
    })(context(partial));
    assert.equal(calls, 2);
    assert.equal(r.assessment.message, "");
    assert.equal(r.fallback, false);
  });
}
test("model cannot authorize solution or inject unsupported evidence", async () => {
  for (const bad of [
    { ...options, solutionAuthorized: true },
    { ...options, action: "finish" },
    { ...options, evidence: ["invented"] },
  ]) {
    await assert.rejects(
      gatewayEvaluator("k", "m", async () => structured(bad))(context(partial)),
      ProviderError,
    );
  }
});

const extracted = {
  low: 0,
  high: 8,
  nextLow: 5,
  nextHigh: 5,
  steps: [
    { mid: 4, value: 23 },
    { mid: 6, value: 38 },
    { mid: 5, value: 31 },
  ],
  finalIndex: 5,
  inspected: 3,
  action: "correct",
};
for (const [kind, text] of [
  ["organizer", official],
  ["table", table],
  [
    "natural language",
    "Starting with the whole array, four holds twenty-three so I move low to five. Six holds thirty-eight so high becomes five. Five holds the target. Found there in three inspections.",
  ],
]) {
  test("validates grounded structured extraction for " + kind, async () => {
    const result = await gatewayEvaluator("k", "m", async () =>
      structured({ ...extracted, evidence: [text] }),
    )(context(text));
    assert.equal(correct(result.assessment), true);
  });
}
test("a correction can complete evidence from earlier learner turns", async () => {
  const first = "low 0, high 8. At 4 is 23, move low to 5.",
    last = "At 6 is 38, high becomes 5. At 5 is 31, found after three inspections.";
  const c = {
    ...context(last),
    turn: 2,
    hints: 1,
    clarificationAllowed: false,
    history: [
      { role: "learner", content: first },
      { role: "tutor", action: "hint", content: "What range remains?" },
    ],
  };
  const result = await gatewayEvaluator("k", "m", async () =>
    structured({ ...extracted, evidence: [first, last] }),
  )(c);
  assert.equal(correct(result.assessment), true);
});
test("unsupported correct verdict and quotes from tutor cannot establish reasoning", async () => {
  for (const evidence of [["5"], [official]]) {
    const c = { ...context("5"), history: [{ role: "tutor", content: official }] };
    await assert.rejects(
      gatewayEvaluator("k", "m", async () => structured({ ...extracted, evidence }))(c),
      ProviderError,
    );
  }
});
test("incomplete and contradictory structured traces never satisfy the marking key", () => {
  for (const defect of [
    { low: 1 },
    { high: 9 },
    { nextLow: 4 },
    { nextHigh: 6 },
    { inspected: 2 },
    { contradiction: true },
    { steps: [{ mid: 23, value: 4 }] },
    { finalIndex: 31 },
  ]) {
    assert.equal(
      correct({ ...emptyAssessment(), ...extracted, evidence: [official], ...defect }),
      false,
    );
  }
});
test("a transient upstream service failure can recover with live assessment", async () => {
  let calls = 0;
  const result = await gatewayEvaluator("k", "m", async () =>
    calls++ ? structured(options) : new Response("", { status: 503 }),
  )(context(partial));
  assert.equal(result.fallback, false);
  assert.equal(calls, 2);
});

test("second generated hint must add a concrete scaffold and avoid repeating the previous hint", async () => {
  const c = {
    ...context(partial),
    turn: 2,
    hints: 1,
    clarificationAllowed: false,
    history: [{ role: "tutor", action: "hint", content: options.message }],
  };
  for (const question of [options.message, "Which range will you use next?"]) {
    const r = await gatewayEvaluator("k", "m", async () =>
      structured({ ...options, message: question }),
    )(c);
    assert.equal(r.assessment.message, "");
  }
  const question =
    "After you exclude the checked middle, which boundary will move and what range remains?";
  const r = await gatewayEvaluator("k", "m", async () =>
    structured({ ...options, message: question }),
  )(c);
  assert.equal(r.assessment.message, question);
});

test("permits brief concept-grounded explanations followed by a Socratic question", async () => {
  const beginner = "i have no idea thats why i came here to understand";
  for (const [learner, explanation] of [
    [
      beginner,
      "Binary search works on a sorted array by checking the middle element first so each step cuts the search space in half. Which two indices mark the start and end of the array?",
    ],
    [
      "what do low and high mean?",
      "Low and high are the boundary indices that mark the current search range in the array. What are the first and last indices before your first comparison?",
    ],
    [
      "how do I calculate mid?",
      "To find the middle index, add the low and high boundary indices, divide by two, and round down. Which index does that give for the full array?",
    ],
  ]) {
    const r = await gatewayEvaluator("k", "m", async () =>
      structured({
        classification: "help",
        evidence: [learner],
        gap: "foundations",
        action: "hint",
        message: explanation,
      }),
    )(context(learner));
    assert.equal(r.fallback, false);
    assert.equal(r.assessment.message, explanation);
  }
});

test("fallback recognizes beginner confusion as foundational help, not off-topic or iterations", async () => {
  const beginner = "i have no idea thats why i came here to understand";
  const r = await gatewayEvaluator(
    "k",
    "m",
    async () => new Response("", { status: 429 }),
  )(context(beginner));
  assert.equal(r.fallback, true);
  assert.equal(r.assessment.classification, "help");
  assert.equal(r.assessment.gap, "foundations");
  assert.equal(r.assessment.action, "hint");
  assert.match(r.assessment.message, /sorted array/i);

  const offTopic = await gatewayEvaluator(
    "k",
    "m",
    async () => new Response("", { status: 429 }),
  )(context("What is the capital of France?"));
  assert.equal(offTopic.fallback, true);
  assert.equal(offTopic.assessment.classification, "offTopic");
  assert.equal(offTopic.assessment.action, "redirect");
});

test("permits conceptual why explanation for low and high boundaries", async () => {
  const explanation =
    "Low and high mark the portion of the array that could still contain the target. As the search continues, these boundaries move to exclude elements that cannot contain it. How could knowing both boundaries help you find the middle index?";
  const r = await gatewayEvaluator("k", "m", async () =>
    structured({
      classification: "help",
      evidence: ["why i need two indexes low and high"],
      gap: "bounds",
      action: "hint",
      message: explanation,
    }),
  )({
    ...context("why i need two indexes low and high"),
    turn: 2,
    hints: 1,
    clarificationAllowed: false,
    history: [
      { role: "learner", content: "i have no idea thats why i came here to understand" },
      { role: "tutor", action: "hint", content: "Which two indices mark the start and end?" },
    ],
  });
  assert.equal(r.fallback, false);
  assert.equal(r.assessment.message, explanation);
});

test("recovers when turn 3 mistakenly returns hint for partial reasoning", async () => {
  for (const variation of [
    "okay understood so my low = 0 and high = 8 and mid = 4 initially",
    "low is 0, high is 8, mid is 4",
    "start at 0 and 8, middle index 4",
  ]) {
    let calls = 0;
    const evaluate = gatewayEvaluator("k", "m", async () => {
      calls++;
      if (calls === 1) {
        return structured({
          classification: "reasoning",
          low: 0,
          high: 8,
          steps: [{ mid: 4, value: null }],
          evidence: [variation],
          gap: "half",
          action: "hint",
          message: "What is the middle value?",
        });
      }
      return structured({
        classification: "reasoning",
        low: 0,
        high: 8,
        steps: [{ mid: 4, value: null }],
        evidence: [variation],
        gap: "half",
        action: "finish",
        message: "",
      });
    });
    const r = await evaluate({
      ...context(variation),
      turn: 3,
      hints: 2,
      clarificationAllowed: false,
      history: [
        { role: "learner", content: "i have no idea thats why i came here to understand" },
        { role: "tutor", action: "hint", content: "Which indices mark the start and end?" },
        { role: "learner", content: "why i need two indexes low and high" },
        { role: "tutor", action: "hint", content: "They mark the remaining range. What is mid?" },
      ],
    });
    assert.equal(calls, 2);
    assert.equal(r.fallback, false);
    assert.equal(r.assessment.action, "finish");
    assert.equal(r.assessment.steps[0].value, null);
  }
});
