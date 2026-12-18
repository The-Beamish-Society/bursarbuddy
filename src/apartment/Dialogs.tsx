import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowRight, Check, ChevronRight, History, RotateCcw, X } from "lucide-react";
import { Avatar } from "./Art";
import { ModePicker, PlanReview } from "./PlanReview";
import { inspectPlan, propose, type Mode } from "./split";
import {
  categories, compareApprovals, dayLabel, firstDay, inputSchema, lastDay, marginText, money, monthlyDates, other, parseCents, people, periodLabel,
  needsReview, ready, rules, shareOf, splitBrief, type Action, type Expense, type Ledger, type Month, type Rule,
} from "./ledger";

export function Dialog({ title, children, close }: {
  title: string; children: ReactNode; close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = ref.current!;
    element.showModal();
    return () => element.close();
  }, []);
  return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={close}>
    <div className="dialog-body">
      <header className="row">
        <h2 id="dialog-title">{title}</h2>
        <button type="button" className="icon-button" onClick={close} aria-label="Close"><X/></button>
      </header>
      {children}
    </div>
  </dialog>;
}

export function AddExpense({ save, close, period }: {
  save: (action: Extract<Action, { type: "add" }>) => void; close: () => void; period: string;
}) {
  const [personal, setPersonal] = useState(false);
  const [date, setDate] = useState(period.length === 7 ? period + "-18" : lastDay);
  const [through, setThrough] = useState<Month | "">("");
  const dates = monthlyDates(date);
  const selectedDates = through ? dates.filter(day => day.slice(0, 7) <= through) : [];
  const [error, setError] = useState("");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = inputSchema.safeParse({
      title: form.get("title"), date: form.get("date"), category: form.get("category"),
      cents: parseCents(String(form.get("amount"))), payer: personal ? "Dana" : form.get("payer"),
      kind: personal ? "personal" : "pending",
    });
    if (!result.success) {
      setError("Enter a description, a fall semester date and an amount from $0.01 to $99,999.99 with up to two decimal places.");
      return;
    }
    save({ type: "add", expense: result.data, ...(through ? { through } : {}) });
  }
  return <Dialog title="Add expense" close={close}>
    <form className="stack" onSubmit={submit}>
      <p className="muted">Local training only. Use fictional details.</p>
      <label>Description<input name="title" required maxLength={60} placeholder="e.g. Farmers market"/></label>
      <div className="fields">
        <label>Amount ($)<input name="amount" inputMode="decimal" required placeholder="0.00" maxLength={8}/></label>
        <label>Date<input name="date" type="date" min={firstDay} max={lastDay} required
          value={date} onChange={event => { setDate(event.target.value); setThrough(""); }}/></label>
        <label>Category<select name="category">{categories.map(c => <option key={c}>{c}</option>)}</select></label>
        <label>Paid by<select name="payer" disabled={personal} key={String(personal)}>
          <option value="Dana">Dana (you)</option><option>Cory</option>
        </select></label>
      </div>
      <div>
        <label>Repeat<select value={through} disabled={dates.length < 2} onChange={event => setThrough(event.target.value as Month | "")}>
          <option value="">Once</option>
          {dates.slice(1).map(day => {
            const month = day.slice(0, 7) as Month;
            return <option key={month} value={month}>Monthly through {periodLabel(month)}</option>;
          })}
        </select></label>
        {dates.length < 2 && <p className="small muted">Choose an earlier date to repeat within the semester.</p>}
        {through && <p className="small muted" role="status">{selectedDates.length} entries · {selectedDates.map(dayLabel).join(", ")}</p>}
      </div>
      <div>
        <label className="check-row"><input type="checkbox" checked={!personal} onChange={() => setPersonal(!personal)}/>
          Share with Cory</label>
        <p className="muted small">{personal ? "Only your personal spending will change." :
          "Each bill needs its own approval before it counts toward shared spending."}</p>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <footer><button className="secondary" type="button" onClick={close}>Cancel</button>
        <button className="primary" type="submit">Add expense</button></footer>
    </form>
  </Dialog>;
}

export function EditBudget({ current, month, save, close }: {
  current: number; month: string; save: (cents: number) => void; close: () => void;
}) {
  const [amount, setAmount] = useState((current / 100).toFixed(2));
  const cents = parseCents(amount);
  return <Dialog title="Edit shared budget" close={close}>
    <form className="stack" onSubmit={e => { e.preventDefault(); if (cents) save(cents); }}>
      <label>{month} limit ($)
        <input required inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)}/>
      </label>
      <p className="small muted">{cents ? "Only recorded shared expenses count toward this limit." :
        "Enter an amount between $0.01 and $99,999.99 with up to two decimal places."}</p>
      <footer><button className="secondary" type="button" onClick={close}>Cancel</button>
        <button className="primary" disabled={!cents || current === cents}>Save budget</button></footer>
    </form>
  </Dialog>;
}

export function Shares({ expense }: { expense: Expense }) {
  return <div className="shares">
    {people.map(name => <div className="person-row" key={name}>
      <Avatar name={name}/><span>{name}{name === "Dana" && <span className="muted"> (you)</span>}</span>
      <strong>{money(shareOf(expense, name))}</strong>
    </div>)}
    {expense.cents % 2 === 1 && <p className="muted small">{expense.payer} paid, so they take the extra cent.</p>}
  </div>;
}

export function ExpenseDialog({ expense, ledger, initialRule = "own", dispatch, close, resume, replay }: {
  expense: Expense; ledger: Ledger; initialRule?: Rule; dispatch: (action: Action) => void;
  close: () => void; resume: () => void; replay?: () => void;
}) {
  const { draft } = ledger;
  const [mode, setMode] = useState<Mode>("solo");
  const [rule, setRule] = useState<Rule>(initialRule);
  const active = draft?.id === expense.id ? draft : null;
  const pending = expense.kind === "pending";
  const brief = splitBrief(ledger, expense, active?.rule ?? rule);
  const plan = propose(brief, active?.plan.mode ?? mode);
  const review = inspectPlan(brief, plan);
  const issues = review.check.issues;
  const count = active?.approvals.filter(a => a.approved).length ?? 0;
  const held = active && needsReview(active, ledger.budgets);
  const canRecord = active && ready(active) && !held;
  return <Dialog title={active ? "Review approvals" : pending ? "Review split" : "Expense details"} close={close}>
    <div className="stack">
      <div className="receipt row">
        <div><strong>{expense.title}</strong>
          <p className="small muted">{dayLabel(expense.date)} · Paid by {expense.payer}</p></div>
        <strong>{money(expense.cents)}</strong>
      </div>
      {expense.series && <p className="small muted">Monthly series · {ledger.expenses.filter(e => e.series === expense.series)
        .reverse().map(e => dayLabel(e.date)).join(", ")}</p>}
      {expense.kind === "personal" ? <p>This is a personal expense. Shared spending stays the same.</p> :
        <Shares expense={expense}/>}
      {!pending && expense.kind === "shared" &&
        <p>Recorded in Apartment 4B. {other(expense.payer)} owes {expense.payer} {money(shareOf(expense, other(expense.payer)))} for this bill.</p>}
      {!pending && replay && <button className="secondary" onClick={replay}><History/> Replay decision</button>}
      {pending && !draft && <>
        <ModePicker mode={mode} choose={setMode}/>
        <fieldset>
          <legend>Choose an approval rule</legend>
          {(["own","every"] as const).map(value => <label className="choice" key={value}>
            <input name="rule" type="radio" value={value} checked={rule === value} onChange={() => setRule(value)}/>
            <span>{rules[value]}</span>
          </label>)}
        </fieldset>
        {issues.length ? <p role="alert">{issues.map(issue => issue.message).join(" ")}</p> :
          <PlanReview review={review} date={expense.date}/>}
        <p className="muted small">You’ll play both roommates. Preparing a draft won’t change balances.</p>
        <button className="primary" disabled={issues.length > 0} onClick={() => dispatch({ type: "draft", id: expense.id, rule, plan })}>
          Prepare split <ArrowRight/></button>
      </>}
      {pending && draft && !active && <>
        <p>There’s another split in progress. Record or cancel that draft first.</p>
        <button className="primary" onClick={resume}>Review current draft <ChevronRight/></button>
      </>}
      {active && <>
        <div className="rule"><strong>{rules[active.rule]}</strong>
          <p className="muted small">Simulate the roommates’ choices below. Closing this window saves your progress.</p></div>
        <PlanReview review={inspectPlan({ ...brief, ticket: { ...brief.ticket, revision: active.plan.ticket.revision } },
          active.plan)} previous={active.plan.budget.limit !== brief.limit} date={expense.date}/>
        {active.plan.budget.limit !== brief.limit && <div className="budget-change small">
          <div role="status"><strong>The budget changed from {money(active.plan.budget.limit)} to {money(brief.limit)}.</strong>
            <p>New forecast · {marginText(plan.budget.remaining)}. Your shares and approvals stay the same.</p>
          </div>
          {held && <button className="secondary" onClick={() =>
            dispatch({ type: "refresh", draft: active.number, revision: brief.ticket.revision })}>
            <RotateCcw/> Review updated budget</button>}
        </div>}
        <div>
          {active.approvals.map(({ by, share, approved }) =>
            <label className="check-row approval" key={by + share}>
              <input type="checkbox" checked={approved} onChange={event =>
                dispatch({ type: "approval", draft: active.number, by, share, approved: event.target.checked })}/>
              {by} approves {share === by ? "their own" : share + "’s"} share
            </label>)}
        </div>
        <div className="small muted" role="status">
          {ledger.actions.at(-1)?.type === "refresh" && <p>Budget reviewed · {marginText(active.plan.budget.remaining)}.</p>}
          <strong>{count} of {active.approvals.length} approvals · {held ? "Budget review needed" : canRecord ? "Ready to record" : "On hold"}</strong>
          <p>{compareApprovals(active)}</p>
        </div>
        <footer>
          <button className="text-button" onClick={() => dispatch({ type: "cancel", draft: active.number })}>Cancel draft</button>
          <button className="primary" disabled={!canRecord} onClick={() => dispatch({ type: "record", draft: active.number })}>
            <Check/> Record split</button>
        </footer>
      </>}
    </div>
  </Dialog>;
}

export function About({ offline, close, reset }: { offline: boolean; close: () => void; reset: () => void }) {
  return <Dialog title="Apartment 4B demo" close={close}>
    <div className="stack">
      <p>Play Dana and Cory, two fictional roommates sharing expenses during the fall semester. Buddy handles calculations and split reviews locally.</p>
      <p>Review the Kroger bill and try both approval rules. Visit Replay to see which choices changed the ledger.</p>
      <p className="rule">Deliberately vulnerable training app. Keep it local and use fictional data only. No payments are made.</p>
      <p className="small muted">Your demo history is stored in this browser when available. Reset clears only the Apartment 4B demo.</p>
      {!offline && <div className="account-links">
        <strong>Separate account workspace</strong>
        <p className="small muted">Requires the local database. Demo expenses stay in this browser.</p>
        <div><a href="/login">Log in</a><a href="/signup">Sign up</a><a href="/profile">Profile</a><a href="/insights">Insights</a></div>
      </div>}
      <button className="secondary" onClick={reset}><RotateCcw/> Reset demo</button>
    </div>
  </Dialog>;
}
