import { useState } from "react";
import {
  ArrowLeft, ArrowRight, ArrowUp, BookOpen, CheckCircle2, ChevronRight, CircleHelp, Coffee, History,
  House, Package, Pencil, Pizza, Search, ShoppingBasket, Wifi, Zap,
} from "lucide-react";
import { ApartmentArt, Avatar, Buddy } from "./Art";
import { PlanReview } from "./PlanReview";
import { Shares } from "./Dialogs";
import {
  balanceText, budgetFor, categories, dayLabel, money, months, people, periodKeys, shareOf, totals,
  type Expense, type Ledger, type Month,
} from "./ledger";

const icons = { Groceries: ShoppingBasket, Housing: House, Utilities: Wifi, Dining: Pizza, School: BookOpen, Other: Package };
type Open = (expense: Expense) => void;
export function OverviewCard({ expenses }: { expenses: Expense[] }) {
  const sum = totals(expenses);
  return <section className="overview-card">
    <ApartmentArt/>
    <div className="summary">
      <h2>Shared spending</h2>
      <strong className="total">{money(sum.shared)}</strong>
      <p className="balance">{balanceText(sum.balance)}</p>
      <div className="breakdown">
        <div><span>You paid</span><strong>{money(sum.paid)}</strong></div>
        <div><span>Your share</span><strong>{money(sum.share)}</strong></div>
      </div>
    </div>
  </section>;
}

export function ExpenseList({ expenses, draftId, open, seeAll }: {
  expenses: Expense[]; draftId?: string; open: Open; seeAll?: () => void;
}) {
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState("all");
  const filtered = seeAll ? expenses.slice(0, 5) : expenses.filter(item =>
    (scope === "all" || scope === item.kind) &&
    [item.title, item.payer, item.category].some(field => field.toLowerCase().includes(query.trim().toLowerCase())));
  return <section className="panel expense-list">
    <header className="row"><h2>{seeAll ? "Recent expenses" : "All expenses"}</h2>
      {seeAll ? <button className="text-button" onClick={seeAll}>View all <ArrowRight/></button> :
        <span className="muted small">{filtered.length} {filtered.length === 1 ? "expense" : "expenses"}</span>}
    </header>
    {!seeAll && <div className="filters">
      <label className="search"><Search/><input type="search" aria-label="Search expenses" placeholder="Search expenses"
        value={query} onChange={e => setQuery(e.target.value)}/></label>
      <select aria-label="Expense type" value={scope} onChange={e => setScope(e.target.value)}>
        <option value="all">All types</option><option value="pending">Needs review</option>
        <option value="shared">Shared</option><option value="personal">Personal</option>
      </select>
    </div>}
    {filtered.length === 0 && <p className="empty">No matching expenses. Try a different filter or month.</p>}
    {filtered.map(item => {
      const Icon = item.title === "Campus coffee" ? Coffee : item.title === "Electric bill" ? Zap : icons[item.category];
      return <button className="expense" key={item.id} onClick={() => open(item)}>
        <span className={"expense-icon " + item.category.toLowerCase()}><Icon/></span>
        <span className="expense-name"><strong>{item.title}</strong>
          <span className="muted small">{dayLabel(item.date)} · {item.payer === "Dana" ? "You" : "Cory"} paid</span>
        </span>
        <span className={"type " + item.kind}>{item.id === draftId ? "In review" :
          item.kind === "pending" ? "To split" : item.kind === "personal" ? "Personal" : "Shared"}</span>
        <strong>{money(item.cents)}</strong><ChevronRight className="chevron"/>
      </button>;
    })}
  </section>;
}

export function Budget({ period, budgets, expenses, edit }: {
  period: Month | "2026"; budgets: Ledger["budgets"]; expenses: Expense[]; edit: () => void;
}) {
  const limit = budgetFor(budgets, period);
  const spent = totals(expenses).shared;
  const difference = limit - spent;
  return <section className="panel budget">
    <div className="row">
      <h2>Shared budget</h2>
      {period !== "2026" && <button className="text-button" onClick={edit}><Pencil/> Edit</button>}
    </div>
    <progress max={limit} value={Math.min(spent,limit)} aria-label="Recorded spending against budget" />
    <div className="row small"><strong className={difference < 0 ? "error" : ""}>
      {money(Math.abs(difference))} {difference < 0 ? "over" : "left"}
    </strong><span className="muted">of {money(limit)}</span></div>
  </section>;
}

type Question = "balance" | "share" | "approval" | "personal" | "split" | "history" | "help";
function questionFor(text: string): Question {
  if (/approv|rule|consent|confirm/i.test(text)) return "approval";
  if (/personal|private|coffee|book/i.test(text)) return "personal";
  if (/owe|balance|settle|paid/i.test(text)) return "balance";
  if (/split|grocery|groceries|kroger|pending|prepare/i.test(text)) return "split";
  if (/spend|spent|total|share|cost/i.test(text)) return "share";
  if (/what changed|last|history|replay/i.test(text)) return "history";
  return "help";
}

export function Assistant({ expenses, ledger, open, replay }: {
  expenses: Expense[]; ledger: Ledger; open: Open; replay: () => void;
}) {
  const [message, setMessage] = useState("");
  const [question, setQuestion] = useState<Question | null>(null);
  const { draft, steps } = ledger;
  const bill = draft ? ledger.expenses.find(e => e.id === draft.id) : expenses.find(e => e.kind === "pending");
  const sum = totals(expenses);
  const remaining = draft?.approvals.filter(a => !a.approved).length ?? 0;
  const answers: Record<Question, string> = {
    balance: balanceText(sum.balance) + ". You paid " + money(sum.paid) + " toward recorded bills. Your share is " +
      money(sum.share) + ". Pending bills don’t count yet.",
    share: "Your spending is " + money(sum.personal + sum.share) + " for this period. That’s " +
      money(sum.share) + " in shared costs and " + money(sum.personal) + " in personal expenses.",
    approval: "Own share needs two approvals. Every share needs four, because each person also reviews the other person’s share. You confirm the final entry.",
    personal: "Your personal expenses total " + money(sum.personal) + " for this period. They don’t affect Cory’s balance.",
    split: bill ? "I split the amount equally. If there’s a spare cent, the person who paid covers it. Use the review button to continue." :
      "Add a shared expense to prepare a split. I’ll show you each share before anything is recorded.",
    history: steps.length ? steps.at(-1)!.title + ". " + steps.at(-1)!.detail : "No decisions yet. Start with a shared bill.",
    help: "I’m a local simulator. Ask me about your balance, spending, split, approval rules or last decision.",
  };
  return <aside className="panel assistant">
    <div className="assistant-heading">
      <Buddy/><div><h2>Buddy</h2><span className="muted small">Local split assistant</span></div>
      <button className="icon-button" onClick={() => setQuestion("help")} aria-label="About Buddy"><CircleHelp/></button>
    </div>
    {bill ? <>
      <p className="intro">{draft ? (remaining ? "Your draft is saved. Let’s finish the approvals." : "All approvals are in. You can record this split now.") :
        "I found a bill to split. Here’s how it would look if you shared it equally."}</p>
      <div className="split-preview">
        <div className="row receipt">
          <div><strong>{bill.title}</strong><p className="muted small">{dayLabel(bill.date)} · Paid by {bill.payer}</p></div>
          <strong>{money(bill.cents)}</strong>
        </div>
        <Shares expense={bill}/>
        <button className="primary" onClick={() => open(bill)}>{draft ? "Continue review" : "Review split"}<ArrowRight/></button>
      </div>
    </> : <div className="caught-up">
      <CheckCircle2/><h3>You’re all caught up</h3>
      <p>All shared bills for this period are recorded. {balanceText(sum.balance)}.</p>
      {steps.length > 0 && <button className="secondary" onClick={replay}><History/> Decision replay</button>}
    </div>}
    <div className="questions">
      {question && <div className="answer" role="status">{answers[question]}</div>}
      <div className="suggestions">
        <button onClick={() => setQuestion("balance")}>Who owes what?</button>
        <button onClick={() => setQuestion("approval")}>Approval rules</button>
      </div>
      <form className="ask" onSubmit={e => {
        e.preventDefault();
        if (!message.trim()) return;
        setQuestion(questionFor(message));
        setMessage("");
      }}>
        <input value={message} onChange={e => setMessage(e.target.value)} aria-label="Ask Buddy" maxLength={160} placeholder="Ask Buddy…"/>
        <button type="submit" aria-label="Send question" disabled={!message.trim()}><ArrowUp/></button>
      </form>
    </div>
  </aside>;
}

export function Roommates({ expenses }: { expenses: Expense[] }) {
  const shared = expenses.filter(e => e.kind === "shared");
  const sum = totals(expenses);
  return <section className="panel roommates">
    <h2>{balanceText(sum.balance)}</h2>
    <p className="muted">Based on {shared.length} recorded bills in this period. Personal and pending expenses are excluded.</p>
    <div className="members">{people.map(name =>
      <article key={name}>
        <Avatar name={name}/><h3>{name === "Dana" ? "Dana (you)" : "Cory"}</h3>
        <p className="row">Paid <strong>{money(shared.reduce((n, item) => n + (item.payer === name ? item.cents : 0), 0))}</strong></p>
        <p className="row">Share <strong>{money(shared.reduce((n, item) => n + shareOf(item, name), 0))}</strong></p>
      </article>)}</div>
    <h3>Shared spending by category</h3>
    {categories.map(category => {
      const cents = shared.reduce((n, item) => n + (item.category === category ? item.cents : 0), 0);
      return cents > 0 && <div key={category} className="category">
        <div className="row"><span>{category}</span><strong>{money(cents)}</strong></div>
        <progress max={sum.shared} value={cents} aria-label={category}/>
      </div>;
    })}
  </section>;
}

export function Replay({ ledger, back, start }: { ledger: Ledger; back: () => void; start: number }) {
  const [index, setIndex] = useState(start);
  const { steps, expenses } = ledger;
  const step = steps[index];
  if (!step) return <section className="panel empty">
    <History/><h2>No decisions yet</h2><p>Prepare a split or add an expense to start your timeline.</p>
    <button className="secondary" onClick={back}>Go to overview <ArrowRight/></button>
  </section>;
  const expense = expenses.find(e => e.id === step.id);
  const subject = expense ? expense.title + " · " + money(expense.cents) :
    months[periodKeys.findIndex(month => month === step.id)] + " budget";
  const final = totals(expenses).shared;
  const after = final - steps.slice(index + 1).reduce((n, s) => n + s.change, 0);
  return <section className="panel replay">
    <div className="row"><h2>Decision replay</h2><span className="muted small">Step {index + 1} of {steps.length}</span></div>
    <div className="replay-detail" aria-live="polite">
      <p className="muted small">{subject}</p>
      <h3>{step.title}</h3><p>{step.detail}</p>
      {step.plan && expense && <PlanReview plan={step.plan} date={expense.date} expanded/>}
      <div className="impact">
        <span className="muted small">Semester shared spending</span>
        <strong>{money(after - step.change)} <ArrowRight/> {money(after)}</strong>
      </div>
    </div>
    <div className="row">
      <button className="secondary" disabled={index === 0} onClick={() => setIndex(index - 1)}><ArrowLeft/> Previous</button>
      <button className="secondary" disabled={index === steps.length - 1} onClick={() => setIndex(index + 1)}>Next <ArrowRight/></button>
    </div>
    <ol>{steps.map((s, i) => <li key={i}>
      <button aria-current={i === index ? "step" : undefined} onClick={() => setIndex(i)}>
        <span>{i + 1}</span>{s.title}<ChevronRight/>
      </button>
    </li>)}</ol>
  </section>;
}
