import { calculate, type Report } from "./reports";
import type { Insight } from "./intents";
import {
  dayLabel, inPeriod, marginText, money, months, needsReview, periodKeys, periodLabel, rules, shareOf, totals,
  type Category, type Expense, type Ledger, type Period, type Person, type Rule,
} from "./ledger";

type Scope = "personal" | "shared" | "paid" | "share" | "spending";
type Topic = {
  kind: "spending" | "split" | Insight;
  period: Period;
  category?: Category;
  title?: string;
  scope?: Scope;
  who?: Person;
  rule?: Rule;
};
export type Reply = {
  text: string;
  topic?: Topic;
  bills?: Expense[];
  rule?: Rule;
  replay?: boolean;
  report?: Report;
  interpretPeriod?: Period;
  suggestions?: Insight[];
};

const labels: [Category, RegExp][] = [
  ["Groceries", /\b(grocer(y|ies)|food)\b/],
  ["Housing", /\b(housing|rent)\b/],
  ["Utilities", /\b(utilities|utility)\b/],
  ["Dining", /\b(dining|restaurants?)\b/],
  ["School", /\b(school|textbooks?)\b/],
  ["Other", /\bother\b/],
];
const guide = "Try “What did I spend on groceries in November?”, “And December?”, “Compare months” or “Split Kroger”. You make all changes in the review window.";

export function reportReply(ledger: Ledger, period: Period, kind: Insight, category?: Category): Reply {
  const report = calculate(ledger, period, kind, category);
  return { text: report.text, topic: { kind, period, category }, report };
}

function periodIn(text: string, selected: Period): Period | "unknown" | undefined {
  const named = months.flatMap((name, i) => {
    const word = name.toLowerCase();
    return new RegExp("\\b(" + word + "|" + word.slice(0, 3) + ")\\b").test(text) ? [periodKeys[i]] : [];
  });
  if (named.length > 1 || /\b(jan(uary)?|feb(ruary)?|mar(ch)?|apr(il)?|may|jun(e)?|jul(y)?|aug(ust)?|week|yesterday|tomorrow|next month|last year|20(?!26)\d\d)\b/.test(text)) return "unknown";
  if (named.length) return named[0];
  if (/\b(term|semester|fall)\b/.test(text)) return "2026";
  const current = selected === "2026" ? "2026-12" : selected;
  if (/\b(last|previous) month\b/.test(text)) return periodKeys[periodKeys.indexOf(current) - 1] ?? "unknown";
  if (/\bthis month\b/.test(text)) return current;
}

function spending(topic: Topic, rows: Expense[]) {
  const { category, scope, who = "Dana" } = topic;
  const recorded = rows.filter(e => e.kind !== "pending");
  const personal = who === "Dana" ? totals(recorded).personal : 0;
  const shared = recorded.filter(e => e.kind === "shared");
  const share = shared.reduce((n, e) => n + shareOf(e, who), 0);
  const subject = who === "Dana" ? "You" : "Cory";
  const possessive = who === "Dana" ? "Your" : "Cory’s";
  const label = topic.title ?? category;
  const prefix = periodLabel(topic.period) + (label ? " · " + label : "") + ". ";
  const suffix = rows.some(e => e.kind === "pending") ? " Pending bills are excluded." : "";
  if (scope === "personal") return prefix + (who === "Dana" ? "Your personal expenses total " + money(personal) + "." :
    "This demo only tracks Dana’s personal expenses.");
  if (scope === "paid") {
    const paid = shared.reduce((n, e) => n + (e.payer === who ? e.cents : 0), 0);
    return prefix + subject + " paid " + money(paid) + " toward shared bills. " + possessive + " share is " + money(share) + "." + suffix;
  }
  if (scope === "shared") return prefix + "Recorded shared bills total " + money(totals(shared).shared) + "." + suffix;
  if (scope === "share" || who === "Cory") return prefix + possessive + " share of recorded bills is " + money(share) + "." + suffix;
  if (!share || !personal) return prefix + "You spent " + money(share + personal) + "." + suffix;
  return prefix + "You spent " + money(share + personal) + " across " + money(share) +
    " in shared costs and " + money(personal) + " in personal expenses." + suffix;
}

// A name or amount can narrow a choice. Never substitute the first open
// expense for an unknown name, even when there is only one open expense.
function splitOptions(text: string, rows: Expense[]) {
  const words = text.match(/[a-z0-9]+/g) ?? [];
  const skip = /^(please|could|would|you|we|us|me|can|i|my|our|the|a|an|that|this|it|show|if|what|how|much|does|do|is|are|to|for|about|from|in|of|on|at|and|with|first|only|split|share|shares|prepare|plan|draft|review|pending|expenses?|bills?|equally|evenly|each|every|own|both|their|roommates?|rule|approves?|approvals?|under|using|last|previous|month|semester|term|fall|2026|sep(tember)?|oct(ober)?|nov(ember)?|dec(ember)?)$/;
  const terms = words.filter(word => !skip.test(word) && !labels.some(([, pattern]) => pattern.test(word)));
  return rows.filter(item => {
    if (item.kind !== "pending") return false;
    const tokens: string[] = (item.title + " " + item.payer + " " + (item.cents / 100).toFixed(2)).toLowerCase().match(/[a-z0-9]+/g) ?? [];
    return terms.every(term => tokens.includes(term));
  });
}

function preview(text: string, topic: Topic, ledger: Ledger, rows: Expense[]): Reply {
  const { draft } = ledger;
  const options = splitOptions(text, rows);
  const { rule } = topic;
  if (!options.length) return { topic, text: "I couldn’t match an open bill in " + periodLabel(topic.period) +
    ". Try the bill name, choose another month or add a shared expense." };
  if (options.length > 1) return { topic, rule, bills: options, text: "I found " + options.length +
    " open bills. Which one did you mean? Choose below or tell me its name." };
  const bill = options[0];
  if (draft && draft.id !== bill.id) return { topic, text: "Another split is in progress. Record or cancel that draft first.",
    bills: ledger.expenses.filter(e => e.id === draft.id) };
  const month = periodKeys.find(m => bill.date.startsWith(m))!;
  const budget = ledger.budgets[month] - totals(inPeriod(ledger.expenses, month)).shared - bill.cents;
  const policy = draft?.rule ?? rule;
  const ruleText = policy ? " " + (draft ? "Current draft rule. " : "") + rules[policy] : "";
  return { topic, bills: options, rule: policy, text: bill.title + " on " + dayLabel(bill.date) + " is " + money(bill.cents) +
    ". Dana’s share would be " + money(shareOf(bill, "Dana")) + " and Cory’s " + money(shareOf(bill, "Cory")) +
    ". After recording, " + months[periodKeys.indexOf(month)] + " would have " + marginText(budget) + "." + ruleText +
    " Nothing has been recorded." };
}

// Chat is read-only. Its only actionable outputs are review and replay links.
export function ask(ledger: Ledger, selected: Period, question: string, last?: Topic): Reply {
  const text = question.trim().toLowerCase().replaceAll("’", "'");
  if (/\b(history|replay|changed|last (action|decision)|what did you (change|do))\b/.test(text)) {
    const step = ledger.steps.at(-1);
    return step ? { text: step.title + ". " + step.detail, replay: true } : { text: "There are no recorded decisions yet." };
  }
  if (/\b(pay|transfer|send|record|cancel|delete|approve|change|edit|set)\b/.test(text) && !/\b(who|how|why|what)\b/.test(text)) {
    return { text: "I can explain or preview a split. Use the controls to make decisions yourself. No changes made." };
  }
  if (/^(help|how can you help|what can you do)[?!.]*$/.test(text)) return { text: guide };
  const named = periodIn(text.replace(/(than|against|versus|vs|compared (?:with|to)) (last|previous) month/, ""), selected);
  if (named === "unknown") return { text: "Choose one month from September to December 2026, or the full fall semester." };
  const categories = labels.filter(([, pattern]) => pattern.test(text));
  if (categories.length > 1) return { text: "Please ask about one category at a time." };
  const category = categories[0]?.[0];
  const follow = /^(and|how about|what about|same|now)\b/.test(text) || Boolean(named && text.split(" ").length <= 2);
  const period = named ?? (follow ? last?.period : undefined) ?? selected;
  const rows = inPeriod(ledger.expenses, period);
  if (/\b(recurring|repeating|monthly bills)\b/.test(text)) return reportReply(ledger, period, "recurring", category);
  if (/\b(biggest|largest|spend (?:the )?most on|spent (?:the )?most on|top categor(?:y|ies)|breakdown)\b/.test(text) && !category) return reportReply(ledger, period, "largest");
  if (/\b(compare months|compare spending|monthly comparison|trend|spending over time|compared (?:with|to) (?:last|previous) month)\b/.test(text)) {
    return reportReply(ledger, period, "trend", category);
  }
  if (/\b(bills to review|pending total|how many pending bills)\b/.test(text)) return reportReply(ledger, period, "pending", category);
  const split = /\b(split|prepare|pending|draft)\b/.test(text);
  if ((!split && /\b(approv\w*|rules?|consent|confirm\w*|missing)\b/.test(text)) || /\bon hold\b/.test(text)) {
    if (!ledger.draft) return { text: "Own share needs two approvals. Reviewing both shares needs four. Each roommate also reviews the other person’s share under that second rule. You confirm the final entry." };
    const missing = ledger.draft.approvals.filter(a => !a.approved).map(a => a.by + " for " + a.share + "’s share");
    const approved = missing.length ? " Still needed — " + missing.join(", ") + "." : " All approvals are in.";
    const next = needsReview(ledger.draft, ledger.budgets) ? " Review the updated budget before recording." :
      missing.length ? "" : " Review and confirm to record.";
    return { text: rules[ledger.draft.rule] + approved + next, bills: ledger.expenses.filter(e => e.id === ledger.draft!.id) };
  }
  if (/\b(budget|afford|limit|left|remaining)\b/.test(text)) return reportReply(ledger, period, "budget");
  if (/\b(owes?|balance|settle)\b/.test(text)) return reportReply(ledger, period, "balance");
  if (follow && last && last.kind !== "spending" && last.kind !== "split" && !category && named) {
    return reportReply(ledger, period, last.kind, last.category);
  }
  const scope: Scope | undefined = /\b(personal|private)\b/.test(text) ? "personal" :
    /\b(paid|pay)\b/.test(text) ? "paid" : /\b(shared|together)\b/.test(text) ? "shared" :
    /\bshare\b/.test(text) ? "share" : undefined;
  const spendingQuestion = /\b(spend|spending|spent|total|costs?|paid|expenses)\b/.test(text);
  if (split || (last?.kind === "split" && !spendingQuestion && !scope && !/\bhelp\b/.test(text))) {
    const rule = /\b(every|both)\b/.test(text) ? "every" : /\bown\b/.test(text) ? "own" : undefined;
    const topic: Topic = { kind: "split", period: named ?? (!split ? last?.period : undefined) ?? period,
      rule: rule ?? (!split ? last?.rule : undefined), category };
    return preview(text, topic, ledger, inPeriod(ledger.expenses, topic.period).filter(e => !category || e.category === category));
  }
  const words = new Set(text.match(/[a-z0-9]+/g));
  const titles = new Set(ledger.expenses.filter(e => e.title.toLowerCase().split(/[^a-z0-9]+/)
    .some(word => word.length > 2 && !/^(the|bill|for|and|our|day|new|night)$/.test(word) &&
      !labels.some(([, pattern]) => pattern.test(word)) && words.has(word))).map(e => e.title));
  if (titles.size > 1) return { text: "Please ask about one expense or category at a time." };
  const title = [...titles][0];
  if (!category && !title && !scope && /\b(costs?|expenses|spending)\b/.test(text) &&
      /\b(increasing|rising|falling|dropping|higher|lower|up|down)\b/.test(text)) {
    return reportReply(ledger, period, "trend");
  }
  if (category || title || spendingQuestion || scope || (follow && last?.kind === "spending")) {
    if (!category && !title && /\b(on|for|at) (?!the (month|semester)|this month|last month|personal expenses|shared bills|shared expenses)/.test(text)) {
      return { text: "I couldn’t match that expense. Try a category such as groceries, utilities or dining." };
    }
    const context = follow && last?.kind === "spending" ? last : undefined;
    const topic: Topic = { kind: "spending", period, category: category ?? (title ? undefined : context?.category),
      title: title ?? (category ? undefined : context?.title),
      scope: scope ?? (/\b(our|we)\b/.test(text) ? "shared" : undefined) ?? (context?.scope === "shared" && /\b(cory|dana|me|my)\b/.test(text) ? "share" : context?.scope),
      who: /\bcory\b/.test(text) ? "Cory" : /\b(dana|i|me|my)\b/.test(text) ? "Dana" : context?.who };
    return { topic, text: spending(topic, rows.filter(e =>
      (!topic.title || e.title === topic.title) && (!topic.category || e.category === topic.category))) };
  }
  return { text: guide, interpretPeriod: period };
}
