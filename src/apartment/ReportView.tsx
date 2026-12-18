import { ChevronDown } from "lucide-react";
import { money } from "./ledger";
import type { Insight } from "./intents";
import { reportNames, type Report } from "./reports";

export function ReportView({ report, matched, choose, suggestions }: {
  suggestions?: Insight[]; report?: Report; matched?: boolean; choose?: (kind: Insight) => void;
}) {
  return <div className="report">
    {matched && report && <p className="small">Local model matched “{reportNames[report.kind]}”</p>}
    {report && <details>
      <summary>Show calculation <ChevronDown/></summary>
      <dl>{report.lines.map(([label, value], i) => <div key={i}>
        <dt>{label}</dt><dd>{money(value)}</dd>
      </div>)}</dl>
      <p className="small">{report.note}</p>
    </details>}
    {choose && suggestions && suggestions.length > 0 && <div className="suggestions">
      {suggestions.map(kind => <button key={kind} onClick={() => choose(kind)}>{reportNames[kind]}</button>)}
    </div>}
    {choose && <select aria-label="Choose calculation" value="" onChange={e => choose(e.target.value as Insight)}>
      <option value="" disabled>{report ? "Check something else…" : "Choose a calculation…"}</option>
      {(Object.keys(reportNames) as Insight[]).map(value =>
        <option key={value} value={value}>{reportNames[value]}</option>)}
    </select>}
  </div>;
}
