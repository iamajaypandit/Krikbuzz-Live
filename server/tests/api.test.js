import test from "node:test";
import assert from "node:assert/strict";

const BASE = process.env.TEST_BASE_URL || "http://localhost:5000";

test("GET /api/health returns ok", async () => {
  const res = await fetch(`${BASE}/api/health`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.status, "ok");
});

test("GET /api/matches returns demo match", async () => {
  const res = await fetch(`${BASE}/api/matches`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.ok(Array.isArray(data.matches));
  assert.equal(data.matches[0].id, "demo");
});

test("GET /api/matches/demo/summary returns highlights array", async () => {
  const res = await fetch(`${BASE}/api/matches/demo/summary?innings=1`);
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.ok(Array.isArray(data.highlights));
});

test("POST /api/auth/login rejects invalid credentials", async () => {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: "wrong@example.com", password: "bad" }),
  });
  assert.ok([400, 401].includes(res.status));
});

test("POST /api/matches/demo/simulate rejects unauthenticated request", async () => {
  const res = await fetch(`${BASE}/api/matches/demo/simulate`, {
    method: "POST",
  });
  assert.equal(res.status, 401);
});