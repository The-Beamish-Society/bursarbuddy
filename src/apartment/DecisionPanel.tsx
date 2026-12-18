import { ChevronDown } from "lucide-react";
import type { DecisionReport } from "./decision";
import { marginText } from "./ledger";
import { PlanReview } from "./PlanReview";

function Comparison({ report }: { report: DecisionReport }) {
  const { input, comparison, status } = report;
  const missing = comparison[input.ticket.rule][input.mode].missing;
  return <details className="comparison">
    <summary>Compare outcomes <ChevronDown/></summary>
    <p className="muted small">Compare the options using the approvals in place {status === "recorded" ? "just before recording" : "at this step"}.
      The selected review is highlighted.</p>
    <table aria-label="Readiness with the same approvals">
      <thead><tr><th scope="col">Rule</th><th scope="col">Buddy only</th><th scope="col">Team review</th></tr></thead>
      <tbody>{(["own", "every"] as const).map(rule =>
        <tr key={rule}>
          <th scope="row">{rule === "own" ? "Own share" : "Both shares"}</th>
          {(["solo", "team"] as const).map(mode => {
            const option = comparison[rule][mode];
            return <td key={mode} aria-current={rule === input.ticket.rule && mode === input.mode || undefined}>
              {option.ready && "Ready"}
              {option.missing.length > 0 && <span>{option.missing.length} missing</span>}
              {option.needsBudget && <span>Review budget</span>}
            </td>;
          })}
        </tr>)}</tbody>
    </table>
    {(["Dana", "Cory"] as const).map(by => {
      const pairs = missing.filter(a => a.by === by);
      if (!pairs.length) return null;
      const what = pairs.length === 2 ? "both shares" : pairs[0].share === by ? "their own share" : pairs[0].share + "’s share";
      return <p className="small" key={by}>{by} still needs to approve {what}.</p>;
    })}
    {comparison.own.team.needsBudget && <p className="small">Team review pauses for a changed forecast. Buddy only shows the new estimate.</p>}
  </details>;
}

export function DecisionPanel({ report, expanded }: { report: DecisionReport; expanded: boolean }) {
  const last = report.reviews.at(-1)!;
  const previous = report.budget.limit !== last.forecast.input.limit;
  return <div className="decision">
    <PlanReview review={last} date={report.input.month} expanded={expanded} previous={previous}/>
    {previous && <p className="budget-change small">
      Updated forecast · {marginText(report.budget.remaining)}.
      {report.status === "budget-review" && " Review the new budget before recording."}
    </p>}
    {report.status !== "cancelled" && <Comparison report={report}/>}
  </div>;
}
