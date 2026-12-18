import {
  balanceText, budgetFor, categories, inPeriod, marginText, money, months, periodKeys, periodLabel, totals,
  type Category, type Expense, type Ledger, type Period,
} from "./ledger";
import type { Insight } from "./intents";

export const reportNames: Record<Insight, string> = {
  budget: "Budget left",
  balance: "Roommate balance",
  largest: "Top categories",
  trend: "Monthly comparison",
  recurring: "Recurring expenses",
  pending: "Bills to review",
};

export type Report = {
  kind: Insight;
  period: Period;
  text: string;
  lines: [string, number][];
  note: string;
};

function pendingTotal(rows: Expense[]) {
  return rows.reduce((n, e) => n + (e.kind === "pending" ? e.cents : 0), 0);
}

// These read-only calculations use the current ledger in the browser.
// A model can suggest which report to open, never its figures or scope.
export function calculate(ledger: Ledger, period: Period, kind: Insight, category?: Category): Report {
  const entries = inPeriod(ledger.expenses, period);
  const rows = category ? entries.filter(e => e.category === category) : entries;
  const sum = totals(rows);
  const pending = pendingTotal(rows);
  const prefix = periodLabel(period) + (category ? " · " + category : "") + ". ";
  function result(text: string, lines: Report["lines"], note: string): Report {
    return { kind, period, text: prefix + text, lines, note };
  }
  switch (kind) {
    case "budget": {
      const limit = budgetFor(ledger.budgets, period);
      const left = limit - sum.shared;
      return result(money(sum.shared) + " of " + money(limit) + " recorded. " + marginText(left) + "." +
        (pending ? " With all " + money(pending) + " in pending bills recorded, you’d have " + marginText(left - pending) + "." :
          " No bills are pending."),
        [["Shared budget", limit], ["Recorded spending", sum.shared], ["Awaiting review", pending], ["After review", left - pending]],
        "The projection assumes every pending bill is recorded. Personal expenses are excluded.");
    }
    case "balance":
      return result(balanceText(sum.balance) + ". You paid " + money(sum.paid) + " toward recorded bills. Your share is " +
        money(sum.share) + ". Pending bills don’t count yet.",
        [["You paid", sum.paid], ["Your share", sum.share], ["Your net balance", sum.balance]],
        "Your payments minus your share. A positive amount is owed to you.");
    case "largest": {
      const costs = categories.map(label => ({
        label, cents: totals(rows.filter(e => e.category === label)).shared,
      })).filter(c => c.cents).sort((a, b) => b.cents - a.cents);
      const top = costs[0];
      const tied = costs.filter(c => c.cents === top.cents);
      const text = !top ? "No shared expenses recorded." : tied.length > 1 ?
        tied.map(c => c.label).join(" and ") + " tie at " + money(top.cents) + " each." :
        top.label + " accounts for " + money(top.cents) + " of " + money(sum.shared) +
        " in shared spending (" + Math.round(top.cents / sum.shared * 100) + "%).";
      return result(text, costs.map(c => [c.label, c.cents]), "Shared expenses only. Pending bills are excluded.");
    }
    case "trend": {
      const keys = period === "2026" ? periodKeys : periodKeys.slice(Math.max(0, periodKeys.indexOf(period) - 1), periodKeys.indexOf(period) + 1);
      const lines: Report["lines"] = keys.map(key => [months[periodKeys.indexOf(key)],
        totals(inPeriod(ledger.expenses, key).filter(e => !category || e.category === category)).shared]);
      const [first, start] = lines[0];
      const [last, end] = lines.at(-1)!;
      const delta = end - start;
      const text = lines.length === 1 ? "September is the first month we have. There’s no earlier month to compare." :
        last + " shared spending " + (delta === 0 ? "matched " + first + "." :
          "was " + money(Math.abs(delta)) + (delta > 0 ? " higher" : " lower") + " than " + first + ".") +
          (last === "December" ? " December only runs through the 18th." : "");
      return result(text, lines, "Recorded shared spending only. The semester compares its first and last months.");
    }
    case "recurring": {
      const recurring = rows.filter(e => e.series);
      const { shared, personal } = totals(recurring);
      const waiting = pendingTotal(recurring);
      return result(recurring.length + " recurring entries. " + money(shared) + " recorded as shared, " +
        money(personal) + " personal and " + money(waiting) + " waiting for review.",
        [["Recorded shared", shared], ["Personal", personal], ["Awaiting review", waiting]],
        "Each monthly installment counts once.");
    }
    case "pending": {
      const waiting = rows.filter(e => e.kind === "pending");
      return result(waiting.length ? waiting.length + (waiting.length === 1 ? " bill needs" : " bills need") +
        " review, totaling " + money(pending) + "." : "No bills are waiting for review.",
        waiting.map(e => [e.title, e.cents]), "These bills do not affect your balance until recorded.");
    }
  }
}
