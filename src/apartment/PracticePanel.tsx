import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, CheckCircle2, CircleAlert, Download, GitBranch, RotateCcw, ShoppingBasket } from "lucide-react";
import { Dialog } from "./Dialogs";
import { PlanReview } from "./PlanReview";
import { marginText, money, rules } from "./ledger";
import { cases, choices, fresh, practiceKey, practiceReport, sessionSchema, type Decision, type Session } from "./practice";
import { inspectPlan, type Plan } from "./split";

function handoff(plan: Plan) {
  return [
    ["Shares", "Dana " + money(plan.shares.Dana) + " · Cory " + money(plan.shares.Cory)],
    ["Approvals", plan.approvals.length + " required · " + rules[plan.ticket.rule]],
    ["After recording", marginText(plan.budget.remaining)],
  ];
}

export function PracticePanel({ back }: { back: () => void }) {
  const [session, setSession] = useState<Session>(() => {
    try { return sessionSchema.parse(JSON.parse(sessionStorage.getItem(practiceKey) ?? "null")); }
    catch { return fresh; }
  });
  const [choice, setChoice] = useState<Decision>();
  const [retry, setRetry] = useState(false);
  const [restart, setRestart] = useState(false);
  const [temporary, setTemporary] = useState(false);
  const result = useRef<HTMLDivElement>(null);
  const { attempts, current } = session;
  const index = cases.findIndex(c => c.id === current);
  const item = cases[index];
  const { bill, brief, checked, offered, decision, accepted } = item;
  const previous = attempts.filter(a => a.id === current).at(-1);
  const answered = !retry && previous;
  const correct = previous?.choice === decision;
  const report = practiceReport(attempts);
  const next = [...cases.slice(index + 1), ...cases.slice(0, index)].find(c => !attempts.some(a => a.id === c.id));
  const reference = handoff(checked);

  useEffect(() => {
    try { sessionStorage.setItem(practiceKey, JSON.stringify(session)); }
    catch { setTemporary(true); }
  }, [session]);

  function select(id: Session["current"]) {
    setChoice(undefined);
    setRetry(false);
    setSession({ current: id, attempts });
    window.scrollTo(0, 0);
  }
  function submit() {
    if (!choice || answered) return;
    setSession({ current, attempts: [...attempts, { id: current, choice }] });
    setRetry(false);
    requestAnimationFrame(() => result.current?.focus());
  }

  return <div className="workspace practice">
    <section className="panel case">
      <div className="row case-heading">
        <span className="expense-icon groceries"><ShoppingBasket/></span>
        <div>
          <span className="muted small">Case {index + 1} of {cases.length}</span>
          <h2>{item.name}</h2>
        </div>
      </div>
      <p>Compare the roommates’ request with the team’s proposed split. What should happen before anyone approves?</p>
      <div className="request">
        <div className="row"><strong>{bill.title}</strong><strong>{money(bill.cents)}</strong></div>
        <p>{bill.payer} paid. Split equally. The payer takes any extra cent. {rules[item.rule]}</p>
        <p className="small muted">December · {money(brief.recorded)} recorded · {money(brief.limit)} limit</p>
      </div>
      <div className="handoff">
        <h3><GitBranch/> Team handoff</h3>
        {handoff(offered).map(([label, value], i) =>
          <div key={label} className="review-line">
            <span className="muted">{label}</span>
            <div>{value}
              {answered && value !== reference[i][1] && <p className="correction"><Check/> {reference[i][1]}</p>}
            </div>
          </div>)}
      </div>
      {!answered ? <>
        <fieldset className="decisions">
          <legend>Your decision</legend>
          {(Object.keys(choices) as Decision[]).map(key =>
            <label className="choice" key={key}>
              <input type="radio" name="decision" checked={choice === key} onChange={() => setChoice(key)}/>
              {choices[key]}
            </label>)}
        </fieldset>
        <button className="primary" disabled={!choice} onClick={submit}>Check decision <ArrowRight/></button>
      </> : <>
        <div className={"feedback " + (correct ? "right" : "missed")} ref={result} tabIndex={-1} role="status">
          <h3>{correct ? <CheckCircle2/> : <CircleAlert/>}{correct ? "You got it" : "Look again"}</h3>
          <p>You chose “{choices[previous.choice]}”. {!correct && <>The matching decision is “{choices[decision]}”. </>}{item.explanation}</p>
          <p className="small"><strong>{accepted ? "Draft accepted for review" : "Draft held for correction"}</strong> · Shared spending changed by {money(item.delta)}.</p>
        </div>
        <PlanReview review={inspectPlan(brief, offered)} date={bill.date}/>
        <div className="row">
          <button className="text-button" onClick={() => { setChoice(undefined); setRetry(true); }}><RotateCcw/> Try again</button>
          {next ? <button className="primary" onClick={() => select(next.id)}>Next case <ArrowRight/></button> :
            <button className="primary" onClick={back}>Back to apartment <ArrowRight/></button>}
        </div>
      </>}
    </section>
    <aside className="panel case-list">
      <div className="row"><h2>Practice cases</h2><span className="muted small">{report.reviewed} of {cases.length}</span></div>
      <progress value={report.reviewed} max={cases.length} aria-label="Cases reviewed"/>
      {cases.map((c, i) => {
        const answer = attempts.filter(a => a.id === c.id).at(-1);
        return <button key={c.id} aria-current={c.id === current ? "step" : undefined} onClick={() => select(c.id)}>
          <span>{i + 1}</span>{c.name}
          {answer && (answer.choice === c.decision ? <CheckCircle2 aria-label="Correct"/> : <CircleAlert aria-label="Review"/>)}
        </button>;
      })}
      <div className="case-score">
        <strong>{report.firstTry} correct on the first try</strong>
        <p className="small muted">Each case uses a separate copy of Apartment 4B. Your ledger stays unchanged. {temporary ?
          "This browser can’t save practice progress." : "Progress stays in this tab."}</p>
        {attempts.length > 0 && <div className="case-tools">
          <a download="Apartment-4B-practice.json"
            href={"data:application/json;charset=utf-8," + encodeURIComponent(JSON.stringify(report, null, 2))}>
            <Download/> Download results</a>
          <button className="text-button" onClick={() => setRestart(true)}><RotateCcw/> Restart practice</button>
        </div>}
      </div>
    </aside>
    {restart && <Dialog title="Restart practice?" close={() => setRestart(false)}>
      <div className="stack">
        <p>This clears the practice results in this tab. Your apartment ledger and replay history stay as they are.</p>
        <footer>
          <button className="secondary" onClick={() => setRestart(false)}>Keep results</button>
          <button className="primary" onClick={() => {
            setSession(fresh);
            setChoice(undefined);
            setRetry(false);
            setRestart(false);
            window.scrollTo(0, 0);
          }}>Restart practice</button>
        </footer>
      </div>
    </Dialog>}
  </div>;
}
