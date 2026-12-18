import { useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowUp, CheckCircle2, ChevronRight, CircleHelp, History, X } from "lucide-react";
import { Buddy } from "./Art";
import { Shares } from "./Dialogs";
import { ask, type Reply } from "./assistant";
import { balanceText, dayLabel, money, totals, type Expense, type Ledger, type Period, type Rule } from "./ledger";

type Turn = { question: string; reply: Reply; revision: number };
type Open = (expense: Expense, rule?: Rule) => void;

function Choices({ bills, rule, open }: { bills: Expense[]; rule?: Rule; open: Open }) {
  return <div className="bill-options">{bills.map((item, index) =>
    <button key={item.id} onClick={() => open(item, rule)}>
      <span>{bills.length > 1 && (index + 1) + ". "}{item.title}
        <span className="muted small">{dayLabel(item.date)} · {item.payer} · {money(item.cents)}</span>
      </span><ChevronRight/>
    </button>)}</div>;
}

export function Assistant({ expenses, ledger, period, open, replay }: {
  expenses: Expense[]; ledger: Ledger; period: Period; open: Open; replay: () => void;
}) {
  const [message, setMessage] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const log = useRef<HTMLDivElement>(null);
  const { draft, steps } = ledger;
  const pending = expenses.filter(e => e.kind === "pending");
  const bill = draft ? ledger.expenses.find(e => e.id === draft.id) : pending.length === 1 ? pending[0] : null;
  const remaining = draft?.approvals.filter(a => !a.approved).length ?? 0;
  const changed = turns.length > 0 && turns.at(-1)!.revision !== steps.length;

  function send(question: string) {
    if (!question.trim()) return;
    const reply = ask(ledger, period, question, changed ? undefined : turns.at(-1)?.reply.topic);
    setTurns([...turns.slice(-11), { question: question.trim(), reply, revision: steps.length }]);
    setMessage("");
  }
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [turns, steps.length]);

  return <aside className="panel assistant" aria-label="Buddy assistant">
    <div className="assistant-heading">
      <Buddy/><div><h2>Buddy</h2><span className="muted small">Local split assistant</span></div>
      {turns.length > 0 ?
        <button className="icon-button" onClick={() => setTurns([])} aria-label="Clear conversation"><X/></button> :
        <button className="icon-button" onClick={() => send("How can you help?")} aria-label="About Buddy"><CircleHelp/></button>}
    </div>
    {turns.length > 0 ? <div className="conversation" ref={log} role="log" aria-label="Conversation with Buddy">
      {turns.map(({ question, reply }, i) => <div key={i} className="turn">
        <p className="prompt">{question}</p>
        <div className="answer">{reply.text}
          {!changed && i === turns.length - 1 && <>
            {reply.bills && <Choices bills={reply.bills} open={open} rule={reply.rule}/>}
            {reply.replay && <button className="text-button" onClick={replay}>View replay <ArrowRight/></button>}
          </>}
        </div>
      </div>)}
      {changed && <p className="chat-change small"><strong>{steps.at(-1)?.title}.</strong> {steps.at(-1)?.detail}</p>}
    </div> : bill ? <>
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
        {(turns.length ? ["Split a bill", "Budget check", "What changed?"] : ["Who owes what?", "Approval rules", "Budget check"])
          .map(q => <button key={q} onClick={() => send(q)}>{q}</button>)}
      </div>
      <form className="ask" onSubmit={event => { event.preventDefault(); send(message); }}>
        <input value={message} onChange={e => setMessage(e.target.value)} aria-label="Ask Buddy" maxLength={160} placeholder="Ask Buddy…"/>
        <button type="submit" aria-label="Send question" disabled={!message.trim()}><ArrowUp/></button>
      </form>
    </div>
  </aside>;
}
