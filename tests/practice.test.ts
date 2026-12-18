import assert from "node:assert/strict";
import { test } from "node:test";
import { cases, exercise, practiceReport, replayReport, sessionSchema } from "../src/apartment/practice";
import { initialLedger } from "../src/apartment/ledger";

test("the ledger independently holds three flawed handoffs and accepts the accurate overrun", () => {
  const before = initialLedger();
  assert.deepEqual(cases.map(c => c.decision), ["approvals", "accept", "shares", "budget"]);
  assert.deepEqual(cases.map(c => c.accepted), [false, true, false, false]);
  for (const item of cases) {
    assert.equal(item.delta, 0);
    assert.deepEqual(exercise(item.id), item);
  }
  assert.equal(exercise("limit").offered.budget.remaining, -3782);
  assert.deepEqual(initialLedger(), before);
});

test("replaying attempts preserves the first choice and recomputes all derived results", () => {
  const report = practiceReport([
    { id: "grocery", choice: "accept" },
    { id: "grocery", choice: "approvals" },
    { id: "market", choice: "shares" },
  ]);
  assert.equal(report.firstTry, 1);
  assert.equal(report.reviewed, 2);
  assert.deepEqual(replayReport({ ...report, firstTry: 3, results: report.results.map(r => ({ ...r, correct: true })) }), report);
  assert.throws(() => replayReport({ version: "unknown", results: [] }));
  assert.throws(() => sessionSchema.parse({ current: "limit", attempts: [{ id: "unknown", choice: "accept" }] }));
});
