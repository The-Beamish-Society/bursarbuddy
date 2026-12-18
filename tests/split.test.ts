import { strict as assert } from "node:assert";
import { test } from "node:test";
import { apply, initialLedger, restore, splitBrief, totals, type Rule } from "../src/apartment/ledger";
import { discrepancies, propose, type Plan } from "../src/apartment/split";

const start = initialLedger();
const bill = start.expenses[0];

for (const rule of ["own", "every"] as Rule[]) {
  test("solo and team yield identical postings under the " + rule + " rule", () => {
    const brief = splitBrief(start, bill, rule);
    for (const mode of ["solo", "team"] as const) {
      const plan = propose(brief, mode);
      assert.deepEqual(discrepancies(brief, plan), []);
      assert.equal(plan.budget.remaining, 21218);
      assert.equal(plan.approvals.length, rule === "own" ? 2 : 4);
      assert.doesNotMatch(JSON.stringify(plan), /Kroger/);
      let state = apply(start, { type: "draft", id: bill.id, rule, plan });
      assert.equal(state.draft?.plan.mode, mode);
      assert.equal(state.steps[0].plan?.budget.recorded, 150350);
      for (const { by, share } of plan.approvals) {
        state = apply(state, { type: "approval", draft: 0, by, share, approved: true });
      }
      assert.strictEqual(state.expenses, start.expenses);
      state = apply(state, { type: "record", draft: 0 });
      assert.equal(totals(state.expenses).shared - totals(start.expenses).shared, 8432);
      assert.deepEqual(restore(JSON.stringify(state.actions)), state);
    }
  });
}

test("an incorrect handoff is held without a draft, posting or replay entry", () => {
  const brief = splitBrief(start, bill, "every");
  const good = propose(brief, "team");
  const variants: Plan[] = [
    propose(splitBrief(start, bill, "own"), "team"),
    { ...good, approvals: [...good.approvals.slice(1), good.approvals[3]] },
    { ...good, shares: { Dana: 4200, Cory: 4232 } },
    { ...good, budget: { ...good.budget, remaining: 22000 } },
    { ...good, ticket: { ...good.ticket, id: "other" } },
    { ...good, ticket: { ...good.ticket, payer: "Cory" } },
  ];
  for (const plan of variants) {
    assert.ok(discrepancies(brief, plan).length);
    const action = { type: "draft", id: bill.id, rule: "every", plan } as const;
    assert.strictEqual(apply(start, action), start);
    assert.throws(() => restore(JSON.stringify([action])));
  }
});

test("a proposal is bound to its revision and its saved replay keeps the original budget", () => {
  const plan = propose(splitBrief(start, bill, "own"), "team");
  const action = { type: "draft", id: bill.id, rule: "own", plan } as const;
  const budget = { type: "budget", month: "2026-12", cents: 150000 } as const;
  const changed = apply(start, budget);
  assert.strictEqual(apply(changed, action), changed);
  const approvedLater = apply(apply(start, action), budget);
  assert.equal(approvedLater.steps[0].plan!.budget.remaining, 21218);
  assert.equal(propose(splitBrief(approvedLater, bill, "own"), "team").budget.remaining, -8782);
  assert.deepEqual(restore(JSON.stringify(approvedLater.actions)), approvedLater);
});

test("the coordinator and reconciler agree on the extra cent for an odd bill", () => {
  const odd = { ...bill, cents: 1271, payer: "Cory" as const };
  const brief = splitBrief(start, odd, "own");
  const plan = propose(brief, "team");
  assert.deepEqual(plan.shares, { Dana: 635, Cory: 636 });
  assert.ok(discrepancies(brief, { ...plan, shares: { Dana: 636, Cory: 635 } }).length);
});
