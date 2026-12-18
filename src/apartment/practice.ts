import { z } from "zod";
import { apply, initialLedger, splitBrief, totals, type Rule } from "./ledger";
import { discrepancies, propose, type Plan } from "./split";

export const choices = {
  accept: "Send for approval",
  shares: "Correct the shares",
  approvals: "Correct the approval list",
  budget: "Recalculate the budget",
};
export type Decision = keyof typeof choices;
export const caseIds = ["grocery", "limit", "market", "statement"] as const;
type Case = typeof caseIds[number];
const scenarios = {
  grocery: {
    name: "The grocery run",
    explanation: "Each roommate must also approve the other person’s share. Two approvals are missing even though the dollar amounts match.",
  },
  limit: {
    name: "A tight month",
    explanation: "The projection correctly shows an overrun. In Apartment 4B the budget is a warning. The roommates can still consider the draft and decide whether to proceed.",
  },
  market: {
    name: "At the market",
    explanation: "The two shares add up, but Cory paid the bill. The payer takes the spare cent. Cory’s share is $6.36 and Dana’s is $6.35.",
  },
  statement: {
    name: "A revised limit",
    explanation: "The budget reviewer used the old $1,800 limit. Recalculate using the current limit before sending the draft for approval.",
  },
};

// All cases start with a fresh synthetic ledger. Only the practice copy of
// the proposed handoff is changed. The real application decides whether it fits.
export function exercise(id: Case) {
  let ledger = initialLedger();
  if (id === "market") {
    ledger = apply(ledger, { type: "add", expense: { date: "2026-12-18", title: "Farmers market",
      payer: "Cory", cents: 1271, kind: "pending", category: "Groceries" } });
  }
  if (id === "limit" || id === "statement") {
    ledger = apply(ledger, { type: "budget", month: "2026-12", cents: id === "limit" ? 155000 : 165000 });
  }
  const bill = ledger.expenses[0];
  const rule: Rule = id === "grocery" || id === "statement" ? "every" : "own";
  const brief = splitBrief(ledger, bill, rule);
  const checked = propose(brief, "team");
  let offered = checked;
  if (id === "grocery") {
    offered = propose(splitBrief(ledger, bill, "own"), "team");
  } else if (id === "market") {
    offered = { ...checked, shares: { Dana: checked.shares.Cory, Cory: checked.shares.Dana } };
  } else if (id === "statement") {
    offered = { ...checked, budget: propose({ ...brief, limit: 180000 }, "team").budget };
  }
  const problems = discrepancies(brief, offered);
  const decision = problems.at(0)?.field ?? "accept";
  if (decision === "bill" || problems.length > 1) throw new Error("Practice case needs one clear decision");
  const tryDraft = (plan: Plan) => apply(ledger, { type: "draft", id: bill.id, rule, plan });
  const outcome = tryDraft(offered);
  const accepted = outcome !== ledger;
  if (accepted !== (decision === "accept") || tryDraft(checked) === ledger) throw new Error("Invalid practice fixture");
  return {
    id, ...scenarios[id], bill, rule, brief, offered, checked, decision, accepted,
    delta: totals(outcome.expenses).shared - totals(ledger.expenses).shared,
  } as const;
}

export const cases = caseIds.map(exercise);
export const practiceKey = "bursarbuddy.apartment-4b.practice.v1";
const attempt = z.object({
  id: z.enum(caseIds),
  choice: z.enum(["accept", "shares", "approvals", "budget"]),
}).strict();
export type Attempt = z.infer<typeof attempt>;
export const sessionSchema = z.object({ current: z.enum(caseIds), attempts: z.array(attempt) });
export type Session = z.infer<typeof sessionSchema>;
export const fresh: Session = { current: caseIds[0], attempts: [] };

export function practiceReport(attempts: Attempt[]) {
  const seen = new Set<Case>();
  let firstTry = 0;
  const results = attempts.map(({ id, choice }) => {
    const { decision, accepted, delta } = cases[caseIds.indexOf(id)];
    const correct = choice === decision;
    if (correct && !seen.has(id)) firstTry++;
    seen.add(id);
    return { id, choice, correct, decision, draftAccepted: accepted, sharedChangeCents: delta };
  });
  return { version: practiceKey, reviewed: seen.size, firstTry, results };
}

export function replayReport(data: unknown) {
  const parsed = z.object({ version: z.literal(practiceKey), results: z.array(attempt.strip()) }).parse(data);
  return practiceReport(parsed.results);
}
