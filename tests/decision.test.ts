import { strict as assert } from "node:assert";
import { test } from "node:test";
import { ask } from "../src/apartment/assistant";
import { checkDecision, decisionAt, decisionStep, replayDecision } from "../src/apartment/decision";
import {
  apply, initialLedger, needsReview, required, restore, splitBrief, totals, type Action, type Ledger, type Rule,
} from "../src/apartment/ledger";
import { inspectPlan, propose, type Mode } from "../src/apartment/split";

const start = initialLedger();
const bill = start.expenses[0];
const change = { type: "budget", month: "2026-12", cents: 150000 } as const;
const record = { type: "record", draft: 0 } as const;
const dana = { type: "approval", draft: 0, by: "Dana", share: "Dana", approved: true } as const;
const cory = { ...dana, by: "Cory", share: "Cory" } as const;
function prepare(mode: Mode, rule: Rule = "own"): Action {
  return { type: "draft", id: bill.id, rule, plan: propose(splitBrief(start, bill, rule), mode) };
}
function run(...actions: Action[]) {
  return actions.reduce((ledger, action) => {
    const next = apply(ledger, action);
    assert.notEqual(next, ledger, JSON.stringify(action));
    return next;
  }, start);
}
function reproduced(ledger: Ledger, index = ledger.actions.length - 1) {
  const saved = decisionAt(ledger, index);
  assert.ok(saved);
  assert.deepEqual(checkDecision(JSON.parse(JSON.stringify(saved))), saved);
  return saved;
}

test("a team rechecks a changed limit without granting approvals or posting a bill", () => {
  const held = run(prepare("team"), dana, cory, change);
  assert.equal(needsReview(held.draft!, held.budgets), true);
  assert.strictEqual(apply(held, record), held);
  assert.match(ask(held, "2026-12", "Why is this split on hold?").text, /Review the updated budget/);
  assert.throws(() => restore(JSON.stringify([...held.actions, record])));
  const refresh = { type: "refresh", draft: 0, revision: 4 } as const;
  assert.strictEqual(apply(held, { ...refresh, revision: 3 }), held);
  assert.strictEqual(apply(held, { ...refresh, draft: 2 }), held);
  const checked = apply(held, refresh);
  assert.strictEqual(checked.draft!.approvals, held.draft!.approvals);
  assert.equal(checked.draft!.number, 0);
  assert.equal(checked.draft!.plan.ticket.revision, 4);
  assert.strictEqual(checked.expenses, held.expenses);
  assert.strictEqual(apply(checked, { ...refresh, revision: 5 }), checked);
  assert.equal(checked.steps[0].plan!.budget.remaining, 21218);
  assert.equal(checked.steps[4].plan!.budget.remaining, -8782);
  const posted = apply(checked, record);
  assert.equal(totals(posted.expenses).shared - totals(start.expenses).shared, 8432);
  assert.strictEqual(apply(posted, record), posted);
  assert.deepEqual(restore(JSON.stringify(posted.actions)), posted);
  const previous = reproduced(posted, 3);
  assert.deepEqual(decisionStep(reproduced(posted), 3), previous);
  assert.equal(previous.status, "budget-review");
  assert.equal(previous.comparison.own.solo.ready, true);
  assert.equal(previous.comparison.own.team.ready, false);
  assert.equal(previous.comparison.every.team.missing.length, 2);
  assert.equal(previous.sharedChangeCents, 0);
  assert.equal(reproduced(posted, 4).status, "ready");
  assert.deepEqual(reproduced(posted).reviews.map(r => r.forecast.remaining), [21218, -8782]);
  assert.equal(reproduced(posted).sharedChangeCents, 8432);
});

test("a stale forecast depends on the reviewed month, not unrelated activity or a previous overrun", () => {
  const other = { ...change, month: "2026-10" } as const;
  const held = run(prepare("team"), other, change, { type: "refresh", draft: 0, revision: 3 }, dana,
    { ...change, cents: 170000 }, cory);
  assert.equal(decisionAt(held, 1), null);
  assert.equal(reproduced(held).input.events.length, 5);
  assert.match(held.steps.at(-1)!.detail, /updated budget/);
  assert.strictEqual(apply(held, record), held);
  const back = apply(held, change);
  assert.equal(reproduced(back).status, "ready");
  assert.equal(reproduced(apply(back, record)).status, "recorded");
  const solo = run(prepare("solo"), dana, change, cory, record);
  assert.equal(reproduced(solo).status, "recorded");
  assert.equal(reproduced(solo).comparison.own.team.needsBudget, true);
  const oldDraft = prepare("team");
  const legacy = restore(JSON.stringify([oldDraft, dana, cory, change, record]));
  assert.equal(reproduced(legacy).input.workflow, 1);
  assert.equal(reproduced(legacy).comparison.own.team.needsBudget, false);
  assert.deepEqual(restore(JSON.stringify(legacy.actions)), legacy);
});

test("the receipt stops at the selected choice and isolates withdrawals, cancellations and retries", () => {
  const history = run(prepare("team", "every"), dana, cory, { ...dana, approved: false },
    { type: "cancel", draft: 0 }, change, { type: "draft", id: bill.id, rule: "own" });
  const original = reproduced(history, 2);
  assert.equal(original.input.limit, 180000);
  assert.equal(original.status, "approvals");
  assert.equal(original.comparison.own.team.ready, true);
  assert.deepEqual(original.comparison.every.team.missing, [
    { by: "Dana", share: "Cory" }, { by: "Cory", share: "Dana" },
  ]);
  assert.equal(reproduced(history, 3).approved.length, 1);
  assert.equal(reproduced(history, 4).status, "cancelled");
  assert.equal(reproduced(history, 4).approved.length, 0);
  assert.equal(decisionAt(history, 5), null);
  assert.equal(reproduced(history).input.ticket.revision, 6);
  assert.equal(reproduced(history).input.events.length, 0);
  assert.equal(reproduced(history).budget.remaining, -8782);
});

test("a receipt only includes the selected split and the reviewer receives three figures", () => {
  const item = { title: "Private description", date: "2026-10-12", payer: "Cory", cents: 1271,
    kind: "pending", category: "Dining" } as const;
  const added = run({ type: "add", expense: item, through: "2026-11" });
  const selected = added.expenses.find(e => e.id === "entry-0-1")!;
  const brief = splitBrief(added, selected, "own");
  const plan = propose(brief, "team");
  const prepared = apply(added, { type: "draft", id: selected.id, plan, rule: "own" });
  const ledger = apply(apply(prepared, { type: "add", expense: { ...item, cents: 91233 } }),
    { ...dana, draft: 1 });
  assert.equal(decisionAt(ledger, 2), null);
  const report = reproduced(ledger);
  assert.equal(report.input.month, "2026-11");
  assert.doesNotMatch(JSON.stringify(report), /Private|description|91233|Kroger|Dining|2026-10/);
  assert.deepEqual(report.reviews[0].forecast.input, { cost: 1271, recorded: brief.recorded, limit: brief.limit });
  assert.deepEqual(report.reviews[0].allocation.shares, { Dana: 635, Cory: 636 });
  const discrepant = inspectPlan(brief, { ...plan, shares: { Dana: 636, Cory: 636 } });
  assert.equal(discrepant.forecast.input.cost, 1272);
  assert.equal(discrepant.check.issues[0].field, "shares");
});

test("every comparison cell agrees with recording the same choices in a separate ledger", () => {
  for (let mask = 0; mask < 16; mask++) {
    const approvals = required("every").filter((_, i) => mask & (1 << i))
      .map(({ by, share }) => ({ type: "approval", draft: 0, by, share, approved: true } as const));
    for (const edits of [[], [change]]) {
      const original = run(prepare("team", "every"), ...approvals, ...edits);
      const { comparison } = reproduced(original);
      for (const rule of ["own", "every"] as const) {
        const valid = approvals.filter(a => rule === "every" || a.by === a.share);
        for (const mode of ["solo", "team"] as const) {
          const alternative = run(prepare(mode, rule), ...valid, ...edits);
          assert.equal(comparison[rule][mode].ready, apply(alternative, record) !== alternative);
        }
      }
    }
  }
});

test("the checker recomputes derived values and rejects impossible event sequences", () => {
  const report = reproduced(run(prepare("team"), dana, change));
  const edited = structuredClone(report);
  edited.sharedChangeCents = 9999;
  edited.reviews[0].forecast.remaining = 1;
  assert.deepEqual(replayDecision(edited), report);
  assert.throws(() => checkDecision(edited), /differs/);
  assert.throws(() => checkDecision({ ...report, extra: "other" }), /differs/);
  assert.deepEqual(checkDecision(Object.fromEntries(Object.entries(report).reverse())), report);
  assert.throws(() => replayDecision({ ...report, version: "other" }));
  const append = (...extra: unknown[]) => replayDecision({ ...report,
    input: { ...report.input, events: [...report.input.events, ...extra] } });
  assert.throws(() => append({ type: "record" }), /on hold/);
  assert.throws(() => append({ type: "refresh", revision: 1 }), /Invalid budget/);
  assert.throws(() => append({ type: "cancel" }, { type: "record" }), /already closed/);
  assert.throws(() => append({ type: "approval", by: "Dana", share: "Cory", approved: true }), /Invalid approval/);
  assert.throws(() => append({ type: "approval", by: "Dana", share: "Dana", approved: true }), /Invalid approval/);
});
