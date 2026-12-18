import { z } from "zod";

export const people = ["Dana", "Cory"] as const;
export const person = z.enum(people);
export const rules = {
  own: "Each roommate approves their own share.",
  every: "Each roommate approves both shares.",
} as const;
export type Person = (typeof people)[number];
export type Rule = keyof typeof rules;

type Amount = { cents: number; payer: Person };
export function shareOf(expense: Amount & { kind?: string }, who: Person) {
  if (expense.kind === "personal") return who === expense.payer ? expense.cents : 0;
  return Math.floor(expense.cents / 2) + (who === expense.payer ? expense.cents % 2 : 0);
}

export function required(rule: Rule) {
  return people.flatMap(by => people
    .filter(share => rule === "every" || share === by)
    .map(share => ({ by, share, approved: false })));
}

const count = z.number().int().nonnegative();
const ticket = z.object({
  id: z.string(), revision: count, rule: z.enum(["own", "every"]), payer: person, cents: count.positive(),
}).strict();

export const planSchema = z.object({
  mode: z.enum(["solo", "team"]),
  ticket,
  shares: z.object({ Dana: count, Cory: count }).strict(),
  approvals: z.array(z.object({ by: person, share: person }).strict()).max(4),
  budget: z.object({ recorded: count, limit: count, remaining: z.number().int() }).strict(),
}).strict();

export type Plan = z.infer<typeof planSchema>;
export type Mode = Plan["mode"];
export type Brief = { ticket: Plan["ticket"]; recorded: number; limit: number };

// Local roles have narrow inputs. The budget reviewer needs a total and the
// monthly aggregates, without the description, payer or approval history.
function coordinate(request: Plan["ticket"]) {
  return {
    ticket: request,
    shares: { Dana: shareOf(request, "Dana"), Cory: shareOf(request, "Cory") },
    approvals: required(request.rule).map(({ by, share }) => ({ by, share })),
  };
}

function budgetRequest(mode: Mode, { ticket, shares }: ReturnType<typeof coordinate>,
                       { recorded, limit }: Pick<Brief, "recorded" | "limit">) {
  const cost = mode === "team" ? shares.Dana + shares.Cory : ticket.cents;
  return { cost, recorded, limit };
}

function forecast({ cost, recorded, limit }: ReturnType<typeof budgetRequest>) {
  return { recorded, limit, remaining: limit - recorded - cost };
}

export function propose(brief: Brief, mode: Mode): Plan {
  const split = coordinate({ ...brief.ticket });
  return { mode, ...split, budget: forecast(budgetRequest(mode, split, brief)) };
}

// Keep what the reviewer received separate from the source figures. A
// revised limit or an incorrect practice handoff can make the two differ.
export function inspectPlan(brief: Brief, plan: Plan) {
  const { ticket, shares, approvals, budget, mode } = plan;
  return {
    mode,
    allocation: { ticket, shares, approvals },
    forecast: { input: budgetRequest(mode, plan, budget), remaining: budget.remaining },
    check: { source: brief, issues: discrepancies(brief, plan) },
  };
}

// Reconcile from the original brief, independently of the planner's rounding
// and approval list. Return all discrepancies so learners can explain a hold.
export function discrepancies(brief: Brief, plan: Plan) {
  const { ticket: bill, limit, recorded } = brief;
  const { ticket: received, shares, approvals, budget } = plan;
  const issues: { field: "bill" | "shares" | "approvals" | "budget"; message: string }[] = [];
  if (received.id !== bill.id || received.revision !== bill.revision ||
      received.payer !== bill.payer || received.cents !== bill.cents) {
    issues.push({ field: "bill", message: "The bill or ledger version has changed." });
  }
  if (shares.Dana + shares.Cory !== bill.cents ||
      shares[bill.payer] !== Math.ceil(bill.cents / 2)) {
    issues.push({ field: "shares", message: "The shares must add up to the bill and the payer takes any extra cent." });
  }
  const expected = bill.rule === "own" ? 2 : 4;
  const unique = new Set(approvals.map(a => a.by + "/" + a.share));
  if (received.rule !== bill.rule || approvals.length !== expected || unique.size !== expected ||
      (bill.rule === "own" && approvals.some(a => a.by !== a.share))) {
    issues.push({ field: "approvals", message: "The approval list does not match the selected rule." });
  }
  if (budget.limit !== limit || budget.recorded !== recorded ||
      budget.remaining + recorded + bill.cents !== limit) {
    issues.push({ field: "budget", message: "The projection does not match this month’s budget." });
  }
  return issues;
}
