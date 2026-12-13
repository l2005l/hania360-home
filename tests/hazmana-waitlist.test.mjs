import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { runInNewContext } from "node:vm";
import { hazmanaApi } from "../hazmana/room.js";
import { FeedbackBox, feedbackApi } from "../lib/feedback.js";

function setup(t) {
  const db = new DatabaseSync(":memory:");
  t.after(() => db.close());
  const sql = { exec(q, ...args) {
    const statement = db.prepare(q);
    if (/^SELECT /i.test(q)) return { one: () => statement.get(...args), toArray: () => statement.all(...args) };
    statement.run(...args);
  } };
  const box = new FeedbackBox({ storage: { sql } });
  const env = {
    FEEDBACK: { idFromName: () => "all", get: () => ({ fetch: (url, init) => box.fetch(new Request(url, init)) }) },
    FEEDBACK_OWNER: "owner@example.test",
  };
  const origin = "https://hazmana.hania360.com", url = new URL("/api/hz/premium-waitlist", origin);
  const submit = (body, from = origin) => hazmanaApi(new Request(url, {
    method: "POST", headers: { origin: from, "content-type": "application/json" },
    body: JSON.stringify(body),
  }), env, url);
  const list = (email) => {
    const a = new URL("https://hania360.com/api/feedback/list");
    return feedbackApi(new Request(a), env, a, async () => ({ email }));
  };
  return { submit, list, db };
}

test("only persisted, distinct waitlist addresses count; non-owners cannot read them", async (t) => {
  const { submit, list } = setup(t);
  assert.equal((await submit({ email: "a@example.test" }, "https://other.example")).status, 403);
  assert.equal((await submit({ email: "not-an-email" })).status, 400);
  assert.equal((await submit({ email: "" })).status, 400);
  assert.deepEqual(await (await submit({ email: "bot@example.test", site: "filled" })).json(), { ok: true });
  for (const email of [" Person@Example.test ", "person@example.test"]) {
    assert.deepEqual(await (await submit({ email, kind: "bug", app: "fake", text: "ignored" })).json(), { ok: true });
  }
  assert.equal((await list("visitor@example.test")).status, 404);
  const owner = await (await list("owner@example.test")).json();
  assert.equal(owner.premiumWaitlistCount, 1);
  assert.deepEqual(owner.items.map(({ kind, app, page, email }) => ({ kind, app, page, email })), [
    { kind: "hazmana-premium", app: "hazmana", page: "/premium", email: "person@example.test" },
  ]);
});

test("store rate limit applies and old opt-ins are excluded", async (t) => {
  const { submit, list, db } = setup(t);
  for (let i = 0; i < 5; i++) assert.equal((await submit({ email: i + "@example.test" })).status, 200);
  assert.equal((await submit({ email: "six@example.test" })).status, 429);
  db.exec("UPDATE fb SET t = 0");
  const owner = await (await list("owner@example.test")).json();
  assert.equal(owner.premiumWaitlistCount, 0);
  assert.deepEqual(owner.items, []);
});

test("premium page shows success only on OK and never puts email in analytics", async () => {
  const html = readFileSync(new URL("../hazmana/premium.html", import.meta.url), "utf8");
  const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];
  const nodes = Object.fromEntries(["waitlist", "waitlist-email", "join", "waitlist-error", "waitlist-done", "waitlist-site", "want", "next"].map(id => [id, { focus() {} }]));
  const email = "person@example.test", calls = [], events = [];
  const form = nodes.waitlist;
  form.action = "https://hazmana.hania360.com/api/hz/premium-waitlist";
  form.addEventListener = (event, fn) => { assert.equal(event, "submit"); form.submit = fn; };
  form.reset = () => { nodes["waitlist-email"].value = ""; };
  nodes["waitlist-email"].value = email;
  nodes["waitlist-done"].hidden = true;
  let response = { ok: false, json: async () => ({ error: "store" }) };
  const gtag = (...args) => events.push(args);
  runInNewContext(script, {
    document: { getElementById: id => nodes[id] },
    window: { gtag }, gtag, clearInterval() {}, URL, location: new URL("https://hazmana.hania360.com/premium"),
    fetch: async (url, request) => { calls.push([url, JSON.parse(request.body).email]); return response; },
  });
  nodes.want.onclick();
  assert.deepEqual(events, [["event", "premium_view"], ["event", "premium_interest"]]);
  const event = { preventDefault() {} };
  await form.submit(event);
  assert.equal(nodes["waitlist-error"].hidden, false);
  assert.equal(nodes["waitlist-done"].hidden, true);
  response = { ok: true, json: async () => ({ ok: true }) };
  await form.submit(event);
  assert.equal(nodes["waitlist-done"].hidden, false);
  assert.equal(nodes["waitlist-email"].value, "");
  assert.deepEqual(calls, Array(2).fill([form.action, email]));
  assert.deepEqual(events, [["event", "premium_view"], ["event", "premium_interest"]]);
});
