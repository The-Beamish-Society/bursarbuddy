import { z } from "zod";

import {
  discrepancies, people, person, planSchema, propose, required, rules, shareOf,
  type Brief, type Person, type Plan, type Rule,
} from "./split";
export { people, required, rules, shareOf, type Person, type Rule };
export const categories = ["Groceries", "Housing", "Utilities", "Dining", "School", "Other"] as const;
export const months = ["September", "October", "November", "December"] as const;
export const firstDay = "2026-09-01";
export const lastDay = "2026-12-18";
export const periodKeys = ["2026-09", "2026-10", "2026-11", "2026-12"] as const;
export type Period = Month | "2026";
export type Month = (typeof periodKeys)[number];
export type Category = (typeof categories)[number];

const semesterDay = z.string().date().min(10).refine(day => day >= firstDay && day <= lastDay);
export const inputSchema = z.object({
  title: z.string().trim().min(1).max(60),
  date: semesterDay,
  category: z.enum(categories),
  cents: z.number().int().min(1).max(9999999),
  payer: person,
  kind: z.enum(["personal", "pending"]),
}).refine(input => input.kind !== "personal" || input.payer === "Dana");
type Input = z.infer<typeof inputSchema>;
export type Expense = Omit<Input, "kind"> & {
  id: string;
  series?: string;
  kind: Input["kind"] | "shared";
};

const sequence = z.number().int().nonnegative();
const actionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("budget"), month: z.enum(periodKeys), cents: z.number().int().min(1).max(9999999) }),
  z.object({ type: z.literal("add"), expense: inputSchema, through: z.enum(periodKeys).optional() }),
  z.object({ type: z.literal("draft"), id: z.string(), rule: z.enum(["own", "every"]), plan: planSchema.optional(),
    workflow: z.union([z.literal(1), z.literal(2)]).optional() }),
  z.object({ type: z.literal("refresh"), draft: sequence, revision: sequence }),
  z.object({ type: z.literal("approval"), draft: sequence, by: person, share: person, approved: z.boolean() }),
  z.object({ type: z.literal("cancel"), draft: sequence }),
  z.object({ type: z.literal("record"), draft: sequence }),
]);
export type Action = z.infer<typeof actionSchema>;
type Approval = { by: Person; share: Person; approved: boolean };
export type Draft = {
  id: string; number: number; rule: Rule; approvals: Approval[]; plan: Plan;
  month: Month; workflow: 1 | 2;
};
type Step = { title: string; detail: string; id: string; change: number; plan?: Plan };
export type Ledger = {
  expenses: Expense[];
  budgets: Record<Month, number>;
  draft: Draft | null;
  actions: Action[];
  steps: Step[];
};

export function money(cents: number) {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
}

export function marginText(cents: number) {
  return money(Math.abs(cents)) + (cents < 0 ? " over budget" : " left");
}

export function parseCents(value: string): number | null {
  const match = /^(\d{1,5})(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!match) return null;
  const cents = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return cents > 0 ? cents : null;
}

export function dayLabel(iso: string) {
  return new Date(iso + "T12:00:00Z").toLocaleDateString("en-US", {
    month: "short", day: "numeric", timeZone: "UTC",
  });
}

// A shorter month uses its last day. The semester cutoff never moves a
// payment forward, so a bill due on the 20th stops in November.
export function monthlyDates(start: string) {
  if (!semesterDay.safeParse(start).success) return [];
  const due = Number(start.slice(-2));
  return periodKeys.filter(key => key >= start.slice(0, 7)).map(key => {
    const end = new Date(Date.UTC(2026, Number(key.slice(-2)), 0)).getUTCDate();
    return key + "-" + String(Math.min(end, due)).padStart(2, "0");
  }).filter(date => date <= lastDay);
}

export function other(who: Person): Person {
  return who === "Dana" ? "Cory" : "Dana";
}

export function totals(expenses: Expense[]) {
  let shared = 0, paid = 0, share = 0, personal = 0;
  for (const item of expenses) {
    if (item.kind === "personal") personal += item.cents;
    if (item.kind !== "shared") continue;
    shared += item.cents;
    if (item.payer === "Dana") paid += item.cents;
    share += shareOf(item, "Dana");
  }
  return { shared, paid, share, personal, balance: paid - share };
}

export function balanceText(balance: number) {
  if (balance === 0) return "You’re even";
  return (balance > 0 ? "Cory owes you " : "You owe Cory ") + money(Math.abs(balance));
}

export function inPeriod(expenses: Expense[], period: string) {
  return expenses.filter(item => item.date.startsWith(period));
}

export function periodLabel(period: Period) {
  return period === "2026" ? "Fall semester" : months[periodKeys.indexOf(period)] + " 2026";
}

export function budgetFor(budgets: Ledger["budgets"], period: Period) {
  return period === "2026" ? Object.values(budgets).reduce((n, x) => n + x, 0) : budgets[period];
}

export function splitBrief(ledger: Ledger, bill: Expense, rule: Rule): Brief {
  const month = bill.date.slice(0, 7) as Month;
  return {
    ticket: { id: bill.id, revision: ledger.actions.length, rule, payer: bill.payer, cents: bill.cents },
    recorded: totals(inPeriod(ledger.expenses, month)).shared,
    limit: ledger.budgets[month],
  };
}

export function ready(draft: Draft) {
  return draft.approvals.every(approval => approval.approved);
}

// Only one bill can be under review. Nothing else can post shared spending
// while it is open, so only a change to this month's limit affects the forecast.
export function needsReview(draft: Draft, budgets: Ledger["budgets"]) {
  return draft.workflow === 2 && draft.plan.mode === "team" && draft.plan.budget.limit !== budgets[draft.month];
}

export function approvalTitle({ by, share, approved }: Approval) {
  return by + (approved ? " approved " : " withdrew approval for ") +
    (share === by ? "their own" : share + "’s") + " share";
}

export function compareApprovals(draft: Draft) {
  const approved = draft.approvals.filter(a => a.approved);
  if (approved.filter(a => a.by === a.share).length < 2) {
    return "Both rules require Dana and Cory to approve their own shares.";
  }
  if (approved.length === 4) return "Both rules are satisfied. Each roommate has approved both shares.";
  if (approved.length === 3) {
    const missing = draft.approvals.find(a => !a.approved)!;
    return "The own-share rule is satisfied. The stricter rule still needs " + missing.by +
      " to approve " + missing.share + "’s share.";
  }
  return "Both approved their own shares. The stricter rule also requires each to approve the other person’s share.";
}

export function initialLedger(): Ledger {
  const expenses: Expense[] = [];
  function add(date: string, title: string, category: Category, cents: number,
               payer: Person, kind: Expense["kind"] = "shared", series?: string) {
    expenses.push({ id: "fall-" + expenses.length, date: "2026-" + date, title, category, cents, payer, kind, series });
  }
  for (const [i, month] of ["09", "10", "11", "12"].entries()) {
    add(month + "-01", "Apartment rent", "Housing", 128000, i % 2 ? "Dana" : "Cory", "shared", "rent");
    add(month + "-04", "Campus bookstore", "School", [12100, 3422, 2399, 3450][i], "Dana", "personal");
    add(month + "-07", "Electric bill", "Utilities", [5868, 7121, 6856, 7240][i], "Cory", "shared", "electric");
    add(month + "-10", "Market run", "Groceries", [6391, 8472, 3981, 5650][i], "Dana");
    add(month + "-12", "Pizza night", "Dining", [2970, 3810, 4625, 3460][i], "Cory");
    add(month + "-14", "Internet bill", "Utilities", 6000, "Cory", "shared", "internet");
    add(month + "-16", "Campus coffee", "Dining", [510, 495, 625, 475][i], "Dana", "personal");
    add(month + "-18", "Kroger groceries", "Groceries", [7826, 6570, 5102, 8432][i], "Dana", i === 3 ? "pending" : "shared");
  }
  return {
    expenses: expenses.reverse(), draft: null, actions: [], steps: [],
    budgets: { "2026-09": 180000, "2026-10": 180000, "2026-11": 180000, "2026-12": 180000 },
  };
}

// The ledger and timeline are two views of the same sequence. An invalid or stale
// command produces neither a ledger edit nor a misleading entry in the timeline.
export function apply(ledger: Ledger, command: Action): Ledger {
  const action = command.type === "draft" && !command.workflow ? { ...command, workflow: 2 as const } : command;
  let { draft, expenses, budgets } = ledger;
  const number = ledger.actions.length;
  function next(id: string, title: string, detail: string, change = 0, plan?: Plan): Ledger {
    return {
      expenses, draft, budgets, actions: [...ledger.actions, action],
      steps: [...ledger.steps, { title, detail, id, change, plan }],
    };
  }
  if (action.type === "budget") {
    if (!actionSchema.safeParse(action).success || budgets[action.month] === action.cents) return ledger;
    const old = budgets[action.month];
    budgets = { ...budgets, [action.month]: action.cents };
    return next(action.month, "Shared budget updated", "Your monthly limit changed from " +
      money(old) + " to " + money(action.cents) + ". Recorded expenses are unchanged.");
  }
  if (action.type === "add") {
    const validated = inputSchema.safeParse(action.expense);
    if (!validated.success) return ledger;
    const expense = { ...validated.data, id: "entry-" + number };
    if (action.through !== undefined) {
      const possible = monthlyDates(expense.date);
      const end = possible.findIndex(date => date.slice(0, 7) === action.through);
      if (end < 1) return ledger;
      const dates = possible.slice(0, end + 1);
      const entries = dates.map((date, index) => ({
        ...expense, date, id: expense.id + "-" + index, series: expense.id,
      }));
      expenses = [...entries, ...expenses].sort((a, b) => b.date.localeCompare(a.date));
      return next(expense.id, "Monthly expenses added", expense.title + " · " + dates.length + " × " +
        money(expense.cents) + " on " + dates.map(dayLabel).join(", ") + ". " +
        (expense.kind === "pending" ? "Each bill needs separate approval." : "Added to personal spending only."));
    }
    expenses = [expense, ...expenses].sort((a, b) => b.date.localeCompare(a.date));
    return next(expense.id, expense.kind === "personal" ? "Personal expense added" : "Bill added for review",
      expense.title + " · " + money(expense.cents) + " paid by " + expense.payer + ".");
  }
  if (action.type === "draft") {
    const bill = expenses.find(item => item.id === action.id && item.kind === "pending");
    if (draft || !bill) return ledger;
    const brief = splitBrief(ledger, bill, action.rule);
    // Histories saved before team mode contain just the id and rule.
    const result = planSchema.safeParse(action.plan ?? propose(brief, "solo"));
    if (!result.success || discrepancies(brief, result.data).length) return ledger;
    const plan = result.data;
    const workflow = action.workflow ?? 2;
    draft = { id: bill.id, number, rule: action.rule, approvals: required(action.rule), plan,
      month: bill.date.slice(0, 7) as Month, workflow };
    return next(bill.id, plan.mode === "team" ? "Team reviewed the split" : "Buddy prepared a split", rules[action.rule] +
      " Dana’s share is " + money(plan.shares.Dana) + " and Cory’s is " + money(plan.shares.Cory) + ".", 0, plan);
  }
  if (!draft || draft.number !== action.draft) return ledger;
  const id = draft.id;
  if (action.type === "approval") {
    const target = draft.approvals.find(a => a.by === action.by && a.share === action.share);
    if (!target || target.approved === action.approved) return ledger;
    draft = { ...draft, approvals: draft.approvals.map(a =>
      a === target ? { ...a, approved: action.approved } : a) };
    const count = draft.approvals.filter(a => a.approved).length;
    return next(id, approvalTitle(action),
      count + " of " + draft.approvals.length + " approvals. " + (needsReview(draft, budgets)
        ? "Review the updated budget before recording. " : ready(draft)
          ? "Ready for your final confirmation. " : "The split is still on hold. ") + compareApprovals(draft));
  }
  if (action.type === "cancel") {
    draft = null;
    return next(id, "Draft cancelled", "Approvals were cleared. The bill is still waiting for a split.");
  }
  const bill = expenses.find(item => item.id === id && item.kind === "pending");
  if (!bill) return ledger;
  if (action.type === "refresh") {
    if (action.revision !== number || !needsReview(draft, budgets)) return ledger;
    const brief = splitBrief(ledger, bill, draft.rule);
    const plan = propose(brief, draft.plan.mode);
    if (discrepancies(brief, plan).length) return ledger;
    const previous = draft.plan.budget.remaining;
    draft = { ...draft, plan };
    return next(id, "Budget reviewed", "The forecast changed from " + marginText(previous) + " to " +
      marginText(plan.budget.remaining) + ". Shares and approvals stayed the same.", 0, plan);
  }
  if (action.type !== "record" || !ready(draft) || needsReview(draft, budgets)) return ledger;
  expenses = expenses.map(item => item.id === id ? { ...item, kind: "shared" } : item);
  draft = null;
  return next(id, "Split recorded", bill.payer + " paid " + money(bill.cents) + ". " +
    other(bill.payer) + " owes " + money(shareOf(bill, other(bill.payer))) + " for this bill.", bill.cents);
}

// Keep each semester's decisions paired with its original seed and event schema.
export const storageKey = "bursarbuddy.apartment-4b.fall-2026.v1";
export function restore(raw: string | null): Ledger {
  if (raw === null) return initialLedger();
  const actions = z.array(actionSchema).parse(JSON.parse(raw));
  let ledger = initialLedger();
  for (const action of actions) {
    // Older team reviews treated a changed forecast as advisory throughout.
    if (action.type === "draft" && action.plan?.mode === "team" && !action.workflow) action.workflow = 1;
    const updated = apply(ledger, action);
    if (updated === ledger) throw new Error("Invalid activity sequence");
    ledger = updated;
  }
  return ledger;
}
