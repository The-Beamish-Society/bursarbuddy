import { ChevronDown, GitBranch, UserRound, UsersRound } from "lucide-react";
import { money, months } from "./ledger";
import type { Mode, Plan } from "./split";

export function ModePicker({ mode, choose }: { mode: Mode; choose: (mode: Mode) => void }) {
  return <div className="mode-picker" role="group" aria-label="Review mode">
    <button aria-pressed={mode === "solo"} onClick={() => choose("solo")}><UserRound/> Buddy only</button>
    <button aria-pressed={mode === "team"} onClick={() => choose("team")}><UsersRound/> Team review</button>
  </div>;
}

export function marginText(cents: number) {
  return money(Math.abs(cents)) + (cents < 0 ? " over budget" : " left");
}

export function PlanReview({ plan, date, expanded = false }: { plan: Plan; date: string; expanded?: boolean }) {
  const { ticket, shares, budget, approvals, mode } = plan;
  const team = mode === "team";
  const month = months[Number(date.slice(5, 7)) - 9];
  return <details className="plan-review" open={expanded}>
    <summary>
      <GitBranch/><span>{team ? "Team handoff" : "Buddy’s plan"}
        <span className="small">{month} after recording · {marginText(budget.remaining)}</span>
      </span><ChevronDown/>
    </summary>
    <div className="plan-details small">
      <p><strong>{team ? "Split coordinator" : "Split"}</strong>
        {ticket.payer} paid {money(ticket.cents)}. Dana takes {money(shares.Dana)} and Cory takes {money(shares.Cory)}.</p>
      <p><strong>{team ? "Budget reviewer" : "Budget"}</strong>
        {money(budget.recorded)} recorded plus {money(ticket.cents)} comes to {money(budget.recorded + ticket.cents)} of {money(budget.limit)}.</p>
      <p><strong>{team ? "Independent check" : "Approval check"}</strong>
        The shares add up. {approvals.length} approvals are required. You decide when to record.</p>
      <span className="muted">{team ? "Three simulated roles exchange only the figures and decisions they need." :
        "One simulated assistant prepares the plan."}</span>
    </div>
  </details>;
}
