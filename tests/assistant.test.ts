import assert from "node:assert/strict";
import { test } from "node:test";
import { ask } from "../src/apartment/assistant";
import { apply, initialLedger } from "../src/apartment/ledger";

const start = initialLedger();
const bill = start.expenses[0];
const dec = "2026-12";

test("a follow-up can change the month, category or roommate while retaining context", () => {
  const first = ask(start, dec, "What did I spend on groceries last month?");
  assert.match(first.text, /November 2026 · Groceries.*\$45\.42/);
  const second = ask(start, dec, "And December?", first.topic);
  assert.match(second.text, /December 2026 · Groceries.*\$28\.25.*Pending/);
  const third = ask(start, dec, "What about utilities?", second.topic);
  assert.match(third.text, /December 2026 · Utilities.*\$66\.20/);
  const whole = ask(start, dec, "What did we spend on groceries in November?");
  assert.match(whole.text, /\$90\.83/);
  assert.match(ask(start, dec, "And Cory?", whole.topic).text, /Cory’s share.*\$45\.41/);
});

test("specific purchases, unsupported periods and missing expenses do not become semester totals", () => {
  assert.match(ask(start, dec, "What did I spend on coffee?").text, /Campus coffee.*\$4\.75/);
  assert.match(ask(start, dec, "How much did I spend on taxis?").text, /couldn’t match/);
  assert.match(ask(start, dec, "How much did I spend in August?").text, /September to December/);
  assert.match(ask(start, "2026-09", "How much did I spend last month?").text, /September to December/);
  assert.match(ask(start, "2026", "How much did we spend on housing?").text, /\$5,120\.00/);
  assert.match(ask(start, dec, "How much did Cory spend on personal expenses?").text, /only tracks Dana/);
});

test("the budget uses recorded spending and projects pending bills separately", () => {
  assert.match(ask(start, dec, "Check the budget").text, /\$296\.50 left.*\$212\.18 left/);
  const updated = apply(start, { type: "budget", month: dec, cents: 150000 });
  assert.match(ask(updated, dec, "Budget check").text, /\$3\.50 over budget.*\$87\.82 over budget/);
  assert.match(ask(updated, dec, "Budget check for the semester").text, /\$6,900\.00/);
  assert.match(ask(updated, dec, "What changed?").text, /Shared budget updated/);
});

test("Buddy clarifies, preserves the requested policy and never changes a bill", () => {
  const ledger = apply(start, { type: "add", expense: { ...bill, title: "Farmers market", cents: 1271, payer: "Cory", kind: "pending" } });
  const snapshot = structuredClone(ledger);
  const question = ask(ledger, dec, "Split a bill under the every share rule");
  assert.equal(question.bills?.length, 2);
  const next = ask(ledger, dec, "Farmers market", question.topic);
  assert.equal(next.bills?.length, 1);
  assert.equal(next.rule, "every");
  assert.match(next.text, /\$6\.35.*\$6\.36.*both shares/);
  assert.equal(ask(ledger, dec, "Split the cinema bill").bills, undefined);
  assert.equal(ask(ledger, dec, "Split Kroger").bills?.[0].id, bill.id);
  assert.match(ask(ledger, dec, "Record the split").text, /No changes/);
  assert.deepEqual(ledger, snapshot);
});

test("a review answer lists only the missing approvals and a receipt reports a real change", () => {
  let ledger = apply(start, { type: "draft", id: bill.id, rule: "own" });
  ledger = apply(ledger, { type: "approval", draft: 0, by: "Dana", share: "Dana", approved: true });
  const reply = ask(ledger, dec, "What approvals are missing?");
  assert.match(reply.text, /Cory for Cory’s/);
  assert.doesNotMatch(reply.text, /Dana for Dana’s/);
  ledger = apply(ledger, { type: "approval", draft: 0, by: "Cory", share: "Cory", approved: true });
  assert.match(ask(ledger, dec, "Approval rules").text, /All approvals/);
  ledger = apply(ledger, { type: "record", draft: 0 });
  assert.match(ask(ledger, dec, "What changed?").text, /Split recorded.*\$84\.32.*\$42\.16/);
  assert.match(ask(ledger, dec, "Who owes what?").text, /\$626\.91/);
  assert.equal(ask(ledger, dec, "Split Kroger").bills, undefined);
});
