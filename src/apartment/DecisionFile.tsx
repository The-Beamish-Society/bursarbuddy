import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Download, FileCheck2 } from "lucide-react";
import { checkDecision, decisionStep, type DecisionReport } from "./decision";
import { DecisionPanel } from "./DecisionPanel";
import { Dialog } from "./Dialogs";
import { approvalTitle, money, periodLabel, rules } from "./ledger";

function stepTitle({ input }: DecisionReport) {
  const event = input.events.at(-1);
  if (!event) return "Split prepared";
  switch (event.type) {
    case "approval": return approvalTitle(event);
    case "budget": return "Budget changed to " + money(event.cents);
    case "refresh": return "Budget reviewed";
    case "record": return "Split recorded";
    case "cancel": return "Draft cancelled";
  }
}

function FileReplay({ report }: { report: DecisionReport }) {
  const last = report.input.events.length;
  const [index, setIndex] = useState(last);
  const step = decisionStep(report, index);
  const { input, approved, sharedChangeCents } = step;
  return <div className="stack file-replay">
    <div className="rule">
      <strong>The file matches the replay.</strong>
      <p className="small">This checks the calculations and choices in the file. It can’t confirm who made them. Your ledger stays unchanged.</p>
    </div>
    <div aria-live="polite">
      <p className="small muted">{periodLabel(input.month)} · {money(input.ticket.cents)} · Step {index + 1} of {last + 1}</p>
      <h3>{stepTitle(step)}</h3>
      <p className="small">{rules[input.ticket.rule]}</p>
      <p className="small">{approved.length} of {step.reviews[0].allocation.approvals.length} approvals · {money(sharedChangeCents)} recorded</p>
    </div>
    <div className="row">
      <button className="secondary" disabled={!index} onClick={() => setIndex(index - 1)}><ArrowLeft/> Previous</button>
      <button className="secondary" disabled={index === last} onClick={() => setIndex(index + 1)}>Next <ArrowRight/></button>
    </div>
    <DecisionPanel report={step} expanded={index === 0 || input.events.at(-1)?.type === "refresh"}/>
  </div>;
}

export function DecisionFiles({ report }: { report: DecisionReport | null }) {
  const picker = useRef<HTMLInputElement>(null);
  const [result, setResult] = useState<DecisionReport | "invalid" | null>(null);
  const [reading, setReading] = useState(false);
  async function read(file: File) {
    setReading(true);
    try { setResult(checkDecision(JSON.parse(await file.text()))); }
    catch { setResult("invalid"); }
    finally { setReading(false); }
  }
  return <div className="decision-files">
    {report && <a download="Apartment-4B-decision.json"
      href={"data:application/json;charset=utf-8," + encodeURIComponent(JSON.stringify(report, null, 2))}>
      <Download/> Download decision</a>}
    <span hidden>
      <input type="file" ref={picker} accept=".json,application/json" aria-label="Decision file" onChange={event => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (file) void read(file);
      }}/>
    </span>
    <button className="text-button" disabled={reading} onClick={() => picker.current?.click()}>
      <FileCheck2/> {reading ? "Checking…" : "Check a decision file"}
    </button>
    {result && <Dialog title="Decision file" close={() => setResult(null)}>
      {result === "invalid" ? <p role="alert">We couldn’t reproduce this decision. Choose an unchanged JSON file from Download decision in Replay.</p> :
        <FileReplay report={result}/>}
    </Dialog>}
  </div>;
}
