import { useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowUp, CheckCircle2, ChevronDown, ChevronRight, CircleHelp, History, X } from "lucide-react";
import { Buddy } from "./Art";
import { Dialog, Shares } from "./Dialogs";
import { ReportView } from "./ReportView";
import { answerSchema, type Insight } from "./intents";
import { reportNames } from "./reports";
import { ask, reportReply, type Reply } from "./assistant";
import { balanceText, dayLabel, money, needsReview, totals, type Expense, type Ledger, type Period, type Rule } from "./ledger";

type Turn = { question: string; reply: Reply; revision: number; matched?: boolean };
type Open = (expense: Expense, rule?: Rule) => void;

function Choices({ bills, rule, open }: { bills: Expense[]; rule?: Rule; open: Open }) {
  return <div className="bill-options">{bills.map((item, index) =>
    <button key={item.id} onClick={() => open(item, rule)}>
      <span>{bills.length > 1 && (index + 1) + ". "}{item.title}
        <span className="muted small">{dayLabel(item.date)} · {item.payer} · {money(item.cents)}</span>
      </span><ChevronRight/>
    </button>)}</div>;
}

export function Assistant({ expenses, ledger, period, open, replay, model, chooseMode }: {
  expenses: Expense[]; ledger: Ledger; period: Period; open: Open; replay: () => void;
  model: boolean; chooseMode?: (enabled: boolean) => void;
}) {
  const [settings, setSettings] = useState(false);
  const [busy, setBusy] = useState(false);
  const pendingRequest = useRef<AbortController | null>(null);
  const [message, setMessage] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const log = useRef<HTMLDivElement>(null);
  const { draft, steps } = ledger;
  const pending = expenses.filter(e => e.kind === "pending");
  const bill = draft ? ledger.expenses.find(e => e.id === draft.id) : pending.length === 1 ? pending[0] : null;
  const remaining = draft?.approvals.filter(a => !a.approved).length ?? 0;
  const changed = turns.length > 0 && turns.at(-1)!.revision !== steps.length;

  function cancel() {
    pendingRequest.current?.abort();
    pendingRequest.current = null;
    setBusy(false);
  }
  useEffect(() => {
    setBusy(false);
    return () => {
      pendingRequest.current?.abort();
      pendingRequest.current = null;
    };
  }, [ledger, model]);

  function append(question: string, reply: Reply, matched = false) {
    setTurns(current => [...current.slice(-11), { question, reply, matched, revision: steps.length }]);
  }

  async function send(question: string) {
    question = question.trim();
    if (!question || pendingRequest.current) return;
    const reply = ask(ledger, period, question, changed ? undefined : turns.at(-1)?.reply.topic);
    setMessage("");
    // Existing lookups, approvals and bill selections stay entirely in the browser.
    if (!model || !reply.interpretPeriod) return append(question, reply);
    const controller = new AbortController();
    pendingRequest.current = controller;
    setBusy(true);
    setMessage(question);
    const scope = reply.interpretPeriod;
    try {
      const response = await fetch("/api/buddy", {
        method: "POST", credentials: "omit", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question }),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]), redirect: "error",
      });
      if (!response.ok) throw new Error("Model unavailable");
      const match = answerSchema.parse(await response.json());
      if (controller.signal.aborted) return;
      if (match.intent === "unknown") {
        append(question, { text: "I’m not sure which figures you mean. What should I check?",
          interpretPeriod: scope, suggestions: match.suggestions });
      } else {
        append(question, reportReply(ledger, scope, match.intent), true);
      }
    } catch {
      if (controller.signal.aborted) return;
      append(question, { text: "The local model is unavailable. You can still pick a calculation.", interpretPeriod: scope });
    } finally {
      if (pendingRequest.current === controller) {
        pendingRequest.current = null;
        setBusy(false);
        setMessage("");
      }
    }
  }

  function chooseReport(kind: Insight, scope: Period) {
    append(reportNames[kind], reportReply(ledger, scope, kind));
  }
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [turns, steps.length]);

  return <aside className="panel assistant" aria-label="Buddy assistant">
    <div className="assistant-heading">
      <Buddy/><div><h2>Buddy</h2>
        {chooseMode ? <button className="engine" onClick={() => setSettings(true)} aria-label="Choose Buddy mode">
          {model ? "Local model" : "Built-in assistant"} <ChevronDown/></button> :
          <span className="muted small">Local split assistant</span>}
      </div>
      {turns.length > 0 ?
        <button className="icon-button" onClick={() => { cancel(); setTurns([]); setMessage(""); }} aria-label="Clear conversation"><X/></button> :
        <button className="icon-button" onClick={() => send("How can you help?")} aria-label="About Buddy"><CircleHelp/></button>}
    </div>
    {turns.length > 0 ? <div className="conversation" ref={log} role="log" aria-label="Conversation with Buddy">
      {turns.map(({ question, reply, matched }, i) => <div key={i} className="turn">
        <p className="prompt">{question}</p>
        <div className="answer">{reply.text}
          {(reply.report || reply.interpretPeriod) && <ReportView report={reply.report} matched={matched} suggestions={reply.suggestions}
            choose={!busy && !changed && i === turns.length - 1 && (matched || reply.interpretPeriod)
              ? kind => chooseReport(kind, reply.interpretPeriod ?? reply.report!.period) : undefined}/>}
          {!busy && !changed && i === turns.length - 1 && <>
            {reply.bills && <Choices bills={reply.bills} open={open} rule={reply.rule}/>}
            {reply.replay && <button className="text-button" onClick={replay}>View replay <ArrowRight/></button>}
          </>}
        </div>
      </div>)}
      {changed && <p className="chat-change small"><strong>{steps.at(-1)?.title}.</strong> {steps.at(-1)?.detail}</p>}
    </div> : bill ? <>
      <p className="intro">{draft && needsReview(draft, ledger.budgets) ? "The budget changed. Review the new forecast before recording this split." :
        draft ? (remaining ? "Your draft is saved. Let’s finish the approvals." : "All approvals are in. You can record this split now.") :
        "I found a bill to split. Here’s how it would look if you shared it equally."}</p>
      <div className="split-preview">
        <div className="row receipt">
          <div><strong>{bill.title}</strong><p className="muted small">{dayLabel(bill.date)} · Paid by {bill.payer}</p></div>
          <strong>{money(bill.cents)}</strong>
        </div>
        <Shares expense={bill}/>
        <button className="primary" onClick={() => open(bill)}>{draft ? "Continue review" : "Review split"}<ArrowRight/></button>
      </div>
    </> : pending.length ? <>
      <p className="intro">I found {pending.length} bills to split. Which should we review?</p>
      <Choices bills={pending} open={open}/>
    </> : <div className="caught-up">
      <CheckCircle2/><h3>You’re all caught up</h3>
      <p>All shared bills for this period are recorded. {balanceText(totals(expenses).balance)}.</p>
      {steps.length > 0 && <button className="secondary" onClick={replay}><History/> Decision replay</button>}
    </div>}
    <div className="questions">
      <div className="suggestions">
        {busy ? <div className="thinking"><span role="status">Checking your question…</span>
          <button onClick={cancel}>Cancel</button></div> :
          (turns.length ? ["Split a bill", "Budget", "What changed?"] : model ?
            ["Are we square?", "Compare months"] : ["Who owes what?", "Approvals", "Budget"])
            .map(q => <button key={q} onClick={() => send(q)}>{q}</button>)}
      </div>
      <form className="ask" onSubmit={event => { event.preventDefault(); send(message); }}>
        <input readOnly={busy} value={message} onChange={e => setMessage(e.target.value)} aria-label="Ask Buddy" maxLength={160} placeholder="Ask Buddy…"/>
        <button type="submit" aria-label="Send question" disabled={busy || !message.trim()}><ArrowUp/></button>
      </form>
    </div>
    {settings && chooseMode && <Dialog title="How Buddy understands you" close={() => setSettings(false)}>
      <div className="stack">
        <p>Buddy always calculates amounts and checks approvals in this browser.</p>
        <div className="engines">
          {[false, true].map(enabled => <button key={String(enabled)} aria-pressed={model === enabled}
            onClick={() => { chooseMode(enabled); setSettings(false); }}>
            <strong>{enabled ? "Local model" : "Built-in assistant"}</strong>
            <span className="small">{enabled ?
              "For unfamiliar wording, send just your current question to the model running in Docker. You can change the calculation it picks." :
              "Use familiar phrases like “Check the budget”. All questions stay in this browser."}</span>
          </button>)}
        </div>
        <p className="small muted">Use fictional details only. Reloading returns to the built-in assistant.</p>
      </div>
    </Dialog>}
  </aside>;
}
