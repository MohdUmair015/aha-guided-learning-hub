import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { createApp } from "../dist/app.js";
import { Runs } from "../dist/runs.js";
import { gatewayEvaluator } from "../dist/provider.js";

async function api(t) {
  let providerCalls = 0;
  const evaluate = gatewayEvaluator("test", "mock", async () => {
    providerCalls++;
    return new Response("", { status: 429 });
  });
  const origin = "https://tutor.example";
  const server = createApp(new Runs(evaluate), [origin]).listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const request = (path, options = {}) =>
    fetch("http://127.0.0.1:" + server.address().port + path, options);
  const post = (path, data) =>
    request(path, {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
  return { request, post, origin, calls: () => providerCalls };
}
test("health, CORS preflight, origin rejection, production paths and fallback snapshots", async (t) => {
  const { request, post, origin, calls } = await api(t);
  assert.deepEqual(await (await request("/health")).json(), { status: "ok" });
  assert.equal(calls(), 0);
  const options = await request("/api/runs", { method: "OPTIONS", headers: { Origin: origin } });
  assert.equal(options.status, 204);
  assert.equal(options.headers.get("access-control-allow-origin"), origin);
  assert.equal(
    (await request("/api/runs", { method: "POST", headers: { Origin: "https://other.example" } }))
      .status,
    403,
  );
  const create = { requestId: randomUUID() },
    initial = await (await post("/api/runs", create)).json();
  const path = "/api/runs/" + initial.runId + "/turn",
    input = { action: "attempt", message: "I will scan one by one", requestId: randomUUID() };
  const hinted = await (await post(path, input)).json();
  assert.equal(hinted.turnsUsed, 1);
  assert.equal(hinted.fallbackUsed, true);
  assert.equal(hinted.messages.at(-1).fallback, true);
  assert.equal(hinted.solution, undefined);
  assert.equal(hinted.evidence, undefined);
  assert.deepEqual(await (await post(path, input)).json(), hinted);
  assert.deepEqual(await (await post("/api/runs", create)).json(), initial);
  const final = await (await post(path, { requestId: randomUUID(), action: "solution" })).json();
  assert.equal(final.solution.finalIndex, 5);
  assert.equal(final.summary.label, "Getting Started");
  assert.equal(calls(), 1);
});
test("invalid bodies, spoofed control fields, conflicting IDs and unknown runs", async (t) => {
  const { request, post } = await api(t);
  assert.equal((await post("/api/runs", { requestId: "bad" })).status, 400);
  const id = (await (await post("/api/runs", { requestId: randomUUID() })).json()).runId;
  const path = "/api/runs/" + id + "/turn",
    item = { action: "attempt", message: "", requestId: randomUUID() };
  for (const body of [
    { ...item, solutionAuthorized: true },
    { ...item, message: "a".repeat(4001) },
    { ...item, action: "solution" },
  ])
    assert.equal((await post(path, body)).status, 400);
  assert.equal((await post(path, { ...item, message: "x".repeat(33000) })).status, 413);
  assert.equal(
    (
      await request(path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{",
      })
    ).status,
    400,
  );
  assert.equal((await post(path, item)).status, 200);
  assert.equal((await post(path, { ...item, message: "changed" })).status, 409);
  assert.equal((await post("/api/runs/" + randomUUID() + "/turn", item)).status, 410);
});
test("quota protection throttles API traffic while health stays available", async (t) => {
  const { request, post } = await api(t);
  for (let i = 0; i < 24; i++)
    assert.equal((await post("/api/runs", { requestId: randomUUID() })).status, 200);
  const limited = await post("/api/runs", { requestId: randomUUID() });
  assert.equal(limited.status, 429);
  assert.ok(limited.headers.has("retry-after"));
  assert.equal((await request("/health")).status, 200);
});
test("translate endpoint validates input and returns 404 for unknown message", async (t) => {
  const { post } = await api(t);
  const created = await (await post("/api/runs", { requestId: randomUUID() })).json();
  assert.equal(
    (await post(`/api/runs/${created.runId}/translate`, { messageId: "missing", language: "fr" }))
      .status,
    400,
  );
  assert.equal(
    (await post(`/api/runs/${created.runId}/translate`, { messageId: "missing", language: "hi" }))
      .status,
    404,
  );
});
