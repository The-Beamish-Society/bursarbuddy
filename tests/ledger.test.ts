import { strict as assert } from "node:assert";
import { test } from "node:test";
import {
  apply, initialLedger, inPeriod, money, monthlyDates, parseCents, people, ready, required, restore,
  shareOf, totals, type Ledger, type Rule,
} from "../src/apartment/ledger";

const start = initialLedger();
const bill = start.expenses[0];
function draft(rule: Rule) {
  return apply(start, { type: "draft", id: bill.id, rule });
}
function sign(ledger: Ledger, all = false) {
  for (const { by, share } of ledger.draft!.approvals) {
    if (by !== share && !all) continue;
    ledger = apply(ledger, { type: "approval", by, share, draft: ledger.draft!.number, approved: true });
  }
  return ledger;
}

test("the fall semester is fixed, with only one open bill", () => {
  assert.deepEqual(initialLedger(), start);
  assert.equal(start.expenses.length, 32);
  assert.equal(start.expenses.filter(item => item.kind === "pending").length, 1);
  assert.equal(inPeriod(start.expenses, "2026-12").length, 8);
  assert.equal(money(bill.cents), "$84.32");
  assert.equal(shareOf(bill, "Cory"), 4216);
});

test("equal shares always reconcile to integer cents", () => {
  for (const payer of people) for (let cents = 1; cents <= 1000; cents++) {
    const item = { ...bill, cents, payer };
    assert.equal(shareOf(item, "Dana") + shareOf(item, "Cory"), cents);
    assert.equal(shareOf(item, payer), Math.ceil(cents / 2));
  }
});

test("a draft and approvals leave the ledger unchanged until explicitly recorded", () => {
  const approved = sign(draft("own"));
  assert.equal(ready(approved.draft!), true);
  assert.strictEqual(approved.expenses, start.expenses);
  const recorded = apply(approved, { type: "record", draft: 0 });
  assert.equal(totals(recorded.expenses).shared - totals(start.expenses).shared, 8432);
  assert.equal(totals(recorded.expenses).balance - totals(start.expenses).balance, 4216);
  assert.equal(recorded.draft, null);
  assert.strictEqual(apply(recorded, { type: "record", draft: 0 }), recorded);
  assert.strictEqual(apply(recorded, { type: "draft", id: bill.id, rule: "own" }), recorded);
  assert.deepEqual(restore(JSON.stringify(recorded.actions)), recorded);
});

test("identical own-share approvals are insufficient under the every-share rule", () => {
  const half = sign(draft("every"));
  assert.equal(required("every").length, 4);
  assert.equal(ready(half.draft!), false);
  assert.strictEqual(apply(half, { type: "record", draft: 0 }), half);
  const full = sign(half, true);
  assert.equal(ready(full.draft!), true);
  assert.equal(apply(full, { type: "record", draft: 0 }).steps.at(-1)?.change, 8432);
});

test("a withdrawn approval blocks posting and a cancelled draft cannot be resumed", () => {
  const approved = sign(draft("own"));
  const held = apply(approved, { type: "approval", draft: 0, by: "Dana", share: "Dana", approved: false });
  assert.strictEqual(apply(held, { type: "record", draft: 0 }), held);
  const cancelled = apply(held, { type: "cancel", draft: 0 });
  const second = apply(cancelled, { type: "draft", id: bill.id, rule: "every" });
  assert.strictEqual(apply(second, { type: "approval", draft: 0, by: "Dana", share: "Dana", approved: true }), second);
  assert.equal(second.draft!.approvals.some(a => a.approved), false);
  assert.deepEqual(restore(JSON.stringify(second.actions)), second);
});

test("no parallel drafts, foreign shares, invalid amounts or personal splits", () => {
  const one = draft("own");
  assert.strictEqual(apply(one, { type: "draft", id: bill.id, rule: "every" }), one);
  assert.strictEqual(apply(one, { type: "approval", draft: 0, by: "Dana", share: "Cory", approved: true }), one);
  for (const invalid of ["0", "", "-10", "11.101", "1e3", "100000", "2,34"]) assert.equal(parseCents(invalid), null);
  assert.equal(parseCents("0.01"), 1);
  assert.equal(parseCents("34.2"), 3420);
  const personal = apply(start, { type: "add", expense: { ...bill, title: "Lunch", kind: "personal" } });
  assert.equal(totals(personal.expenses).shared, totals(start.expenses).shared);
  assert.strictEqual(apply(personal, { type: "draft", id: personal.expenses[0].id, rule: "own" }), personal);
});

test("corrupt or out-of-order history cannot create a posted split", () => {
  assert.throws(() => restore("{"));
  assert.throws(() => restore('[{"type":"record","draft":0}]'));
  assert.throws(() => restore('[{"type":"add","expense":{"cents":1.1}}]'));
  assert.throws(() => restore(JSON.stringify([{ type: "add", expense: { ...bill, date: "2026-11-31" } }])));
});

test("each monthly budget can change without affecting spending or pending approvals", () => {
  const half = sign(draft("every"));
  const updated = apply(half, { type: "budget", month: "2026-12", cents: 120500 });
  assert.strictEqual(half.expenses, updated.expenses);
  assert.strictEqual(half.draft, updated.draft);
  assert.equal(updated.budgets["2026-12"], 120500);
  assert.equal(updated.budgets["2026-11"], 180000);
  assert.deepEqual(restore(JSON.stringify(updated.actions)), updated);
  assert.strictEqual(apply(updated, { type: "budget", month: "2026-12", cents: 0 }), updated);
});

test("replay distinguishes the two rules at the exact same point in the exercise", () => {
  const own = sign(draft("own"));
  const every = sign(draft("every"));
  assert.match(own.steps.at(-1)!.detail, /Ready for your final confirmation/);
  assert.match(every.steps.at(-1)!.detail, /still on hold/);
  assert.match(every.steps.at(-1)!.detail, /other person’s share/);
});

test("monthly dates respect month ends and never invent an early payment at the semester cutoff", () => {
  assert.deepEqual(monthlyDates("2026-10-31"), ["2026-10-31", "2026-11-30"]);
  assert.deepEqual(monthlyDates("2026-11-18"), ["2026-11-18", "2026-12-18"]);
  assert.deepEqual(monthlyDates("2026-11-19"), ["2026-11-19"]);
  assert.deepEqual(monthlyDates("2026-11-31"), []);
  const expense = { title: "Shuttle", cents: 2000, date: "2026-10-31", category: "Other", kind: "personal", payer: "Dana" } as const;
  for (const through of ["2026-09", "2026-10", "2026-12"] as const) {
    assert.strictEqual(apply(start, { type: "add", expense, through }), start);
  }
  const updated = apply(start, { type: "add", expense, through: "2026-11" });
  assert.equal(totals(updated.expenses).personal - totals(start.expenses).personal, 4000);
  assert.equal(totals(updated.expenses).shared, totals(start.expenses).shared);
  assert.deepEqual(restore(JSON.stringify(updated.actions)), updated);
});

test("approving one monthly installment leaves all its siblings pending", () => {
  const expense = { title: "Water", cents: 1035, date: "2026-09-11", category: "Utilities", kind: "pending", payer: "Cory" } as const;
  const added = apply(start, { type: "add", expense, through: "2026-12" });
  const siblings = added.expenses.filter(e => e.title === expense.title);
  assert.equal(siblings.length, 4);
  assert.equal(new Set(siblings.map(e => e.id)).size, 4);
  assert.equal(new Set(siblings.map(e => e.series)).size, 1);
  assert.strictEqual(totals(added.expenses).shared, totals(start.expenses).shared);
  const approved = sign(apply(added, { type: "draft", id: siblings[2].id, rule: "own" }));
  const posted = apply(approved, { type: "record", draft: approved.draft!.number });
  assert.equal(totals(posted.expenses).shared - totals(start.expenses).shared, 1035);
  assert.equal(posted.expenses.filter(e => e.title === expense.title && e.kind === "pending").length, 3);
  const another = apply(posted, { type: "draft", id: siblings[0].id, rule: "own" });
  assert.equal(another.draft?.approvals.some(a => a.approved), false);
  assert.deepEqual(restore(JSON.stringify(another.actions)), another);
});
