import { z } from "zod";
import { periodKeys, type Ledger, type Month } from "./ledger";
import { inspectPlan, person, planSchema, propose, required, type Brief, type Mode, type Plan, type Rule } from "./split";

const version = "bursarbuddy.apartment-4b.decision.v1";
const amount = z.number().int().min(1).max(9999999);
const revision = z.number().int().nonnegative().safe();
const eventSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("budget"), cents: amount }).strict(),
  z.object({ type: z.literal("approval"), by: person, share: person, approved: z.boolean() }).strict(),
  z.object({ type: z.literal("refresh"), revision }).strict(),
  z.object({ type: z.literal("cancel") }).strict(),
  z.object({ type: z.literal("record") }).strict(),
]);
const inputSchema = z.object({
  workflow: z.union([z.literal(1), z.literal(2)]),
  month: z.enum(periodKeys),
  mode: planSchema.shape.mode,
  ticket: planSchema.shape.ticket.extend({
    id: z.string().regex(/^(fall-\d+|entry-\d+(-\d+)?)$/), cents: amount, revision,
  }),
  recorded: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER - 9999999),
  limit: amount,
  events: z.array(eventSchema),
}).strict();
type Input = z.infer<typeof inputSchema>;

// The browser exports the handoffs that the ledger actually accepted. The
// standalone checker reconstructs them using just the original inputs.
function evaluate(input: Input, saved?: Plan[]) {
  const { mode, ticket, recorded, workflow } = input;
  let brief: Brief = { ticket, recorded, limit: input.limit };
  function review(index: number) {
    const plan = saved?.[index] ?? propose(brief, mode);
    return inspectPlan(brief, plan);
  }
  const reviews = [review(0)];
  const approvals = required(ticket.rule);
  let limit = input.limit;
  let closed: "cancelled" | "recorded" | undefined;
  const stale = (reviewer: Mode) => reviewer === "team" && workflow === 2 && brief.limit !== limit;
  let earliest = ticket.revision + 1;
  for (const event of input.events) {
    if (closed) throw new Error("Decision already closed");
    switch (event.type) {
      case "approval": {
        const pair = approvals.find(a => a.by === event.by && a.share === event.share);
        if (!pair || pair.approved === event.approved) throw new Error("Invalid approval change");
        pair.approved = event.approved;
        break;
      }
      case "budget":
        if (event.cents === limit) throw new Error("Unchanged budget");
        limit = event.cents;
        break;
      case "refresh":
        if (!stale(mode) || event.revision < earliest) throw new Error("Invalid budget review");
        earliest = event.revision;
        brief = { ticket: { ...ticket, revision: event.revision }, recorded, limit };
        reviews.push(review(reviews.length));
        break;
      case "record":
        if (stale(mode) || approvals.some(a => !a.approved)) throw new Error("Split still on hold");
        closed = "recorded";
        break;
      case "cancel":
        closed = "cancelled";
        break;
    }
    earliest++;
  }
  // Compare the same choices under each rule. A cancellation clears them.
  const approved = closed === "cancelled" ? [] : approvals.filter(a => a.approved);
  function compare(rule: Rule, reviewer: Mode) {
    const alternative = propose({ ...brief, ticket: { ...brief.ticket, rule } }, reviewer);
    const missing = alternative.approvals.filter(({ by, share }) => !approved.some(a => a.by === by && a.share === share));
    const needsBudget = stale(reviewer);
    return { missing, needsBudget, ready: !needsBudget && !missing.length };
  }
  const comparison = {
    own: { solo: compare("own", "solo"), team: compare("own", "team") },
    every: { solo: compare("every", "solo"), team: compare("every", "team") },
  };
  const chosen = comparison[ticket.rule][mode];
  const status = closed ?? (chosen.ready ? "ready" : chosen.needsBudget ? "budget-review" : "approvals");
  const budget = { limit, remaining: limit - recorded - ticket.cents };
  const sharedChangeCents = closed === "recorded" ? ticket.cents : 0;
  return { version, input, reviews, approved, comparison, status, budget, sharedChangeCents };
}
export type DecisionReport = ReturnType<typeof evaluate>;

export function replayDecision(data: unknown) {
  const { input } = z.object({ version: z.literal(version), input: inputSchema }).parse(data);
  return evaluate(input);
}

// Compare JSON values independent of object key order. Only walk fields
// present in the recomputed report, requiring an exact match at each level.
function matches(expected: unknown, actual: unknown): boolean {
  if (expected === actual) return true;
  if (!expected || !actual || typeof expected !== "object" || typeof actual !== "object" ||
      Array.isArray(expected) !== Array.isArray(actual)) return false;
  const entries = Object.entries(expected);
  return entries.length === Object.keys(actual).length && entries.every(([key, value]) =>
    Object.hasOwn(actual, key) && matches(value, (actual as Record<string, unknown>)[key]));
}

export function checkDecision(data: unknown) {
  const report = replayDecision(data);
  if (!matches(report, data)) throw new Error("The saved decision differs from the replay.");
  return report;
}

export function decisionStep({ input }: DecisionReport, index: number) {
  return evaluate({ ...input, events: input.events.slice(0, index) });
}

// Select a single review, stopping at this exact step even when the same
// bill was cancelled, drafted again or recorded later. No descriptions,
// chat or unrelated ledger entries go into the download.
export function decisionAt(ledger: Ledger, index: number): DecisionReport | null {
  const { actions, steps } = ledger;
  const selected = actions[index];
  if (!selected || selected.type === "add") return null;
  let start = index;
  if (selected.type === "budget") {
    while (start >= 0 && actions[start].type !== "draft") {
      if (actions[start].type === "cancel" || actions[start].type === "record") return null;
      start--;
    }
  } else if (selected.type !== "draft") start = selected.draft;
  const draft = actions[start];
  if (draft?.type !== "draft") return null;
  const first = steps[start].plan!;
  const bill = ledger.expenses.find(e => e.id === draft.id)!;
  const month = bill.date.slice(0, 7) as Month;
  if (selected.type === "budget" && month !== selected.month) return null;
  const events: Input["events"] = [];
  const plans = [first];
  for (let i = start + 1; i <= index; i++) {
    const action = actions[i];
    switch (action.type) {
      case "budget":
        if (action.month === month) events.push({ type: "budget", cents: action.cents });
        break;
      case "approval":
        events.push({ type: "approval", by: action.by, share: action.share, approved: action.approved });
        break;
      case "refresh":
        events.push({ type: "refresh", revision: action.revision });
        plans.push(steps[i].plan!);
        break;
      case "record":
      case "cancel":
        events.push({ type: action.type });
    }
  }
  const report = evaluate({
    month, workflow: draft.workflow ?? 1, mode: first.mode, ticket: first.ticket,
    recorded: first.budget.recorded, limit: first.budget.limit, events,
  }, plans);
  // Export the observed posting so the checker can compare it to the amount due.
  return { ...report, sharedChangeCents: steps[index].change };
}
