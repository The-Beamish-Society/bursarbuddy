import assert from "node:assert/strict";
import { test } from "node:test";
import { ask, reportReply } from "../src/apartment/assistant";
import { insights } from "../src/apartment/intents";
import { apply, initialLedger, inPeriod, totals } from "../src/apartment/ledger";
import { calculate } from "../src/apartment/reports";

const start = initialLedger();
const dec = "2026-12";

test("every report uses the ledger without creating decisions or changing spending", () => {
  const snapshot = structuredClone(start);
  for (const kind of insights.options) {
    const reply = reportReply(start, dec, kind);
    assert.equal(reply.report?.kind, kind);
    assert.equal(reply.bills, undefined);
    assert.equal(reply.rule, undefined);
    assert.ok(reply.report?.lines.every(([, cents]) => Number.isSafeInteger(cents)));
  }
  assert.deepEqual(start, snapshot);
});

test("monthly comparisons disclose December's partial month and use the right reference period", () => {
  const reply = ask(start, dec, "Compare months");
  assert.match(reply.text, /\$42\.14 lower than November.*18th/);
  assert.deepEqual(reply.report?.lines, [["November", 154564], ["December", 150350]]);
  const earlier = ask(start, dec, "And November?", reply.topic);
  assert.deepEqual(earlier.report?.lines.map(([month]) => month), ["October", "November"]);
  assert.match(ask(start, "2026-09", "Compare months").text, /no earlier month/);
  assert.equal(ask(start, "2026", "Compare months").report?.lines.length, 4);
});

test("the report separates posted, pending and personal expenses", () => {
  const ranked = ask(start, dec, "What did we spend the most on?");
  assert.match(ranked.text, /Housing.*\$1,280\.00.*85%/);
  assert.equal(ranked.report?.lines.reduce((n, [, cents]) => n + cents, 0), totals(inPeriod(start.expenses, dec)).shared);
  assert.deepEqual(calculate(start, dec, "pending").lines, [["Kroger groceries", 8432]]);
  assert.deepEqual(calculate(start, dec, "balance").lines.at(-1), ["Your net balance", 58475]);
  const before = calculate(start, dec, "budget");
  const updated = apply(start, { type: "budget", month: dec, cents: 150000 });
  assert.deepEqual(calculate(updated, dec, "budget").lines.at(-1), ["After review", -8782]);
  assert.deepEqual(before.lines.at(-1), ["After review", 21218]);
});

test("only unfamiliar questions are candidates for interpretation", () => {
  for (const question of ["Split Kroger", "Record the split", "Budget", "Approvals", "Replay",
    "How much did I spend on groceries?", "Who owes what?", "How much did I spend in June?"]) {
    assert.equal(ask(start, dec, question).interpretPeriod, undefined, question);
  }
  assert.equal(ask(start, dec, "Are we square?").interpretPeriod, dec);
  assert.equal(ask(start, dec, "Where did our money go in October?").interpretPeriod, "2026-10");
});
