import { ChevronDown, GitBranch, UserRound, UsersRound } from "lucide-react";
import { marginText, money, months, rules } from "./ledger";
import type { inspectPlan, Mode } from "./split";

export function ModePicker({ mode, choose }: { mode: Mode; choose: (mode: Mode) => void }) {
  return <div className="mode-picker" role="group" aria-label="Review mode">
    <button aria-pressed={mode === "solo"} onClick={() => choose("solo")}><UserRound/> Buddy only</button>
    <button aria-pressed={mode === "team"} onClick={() => choose("team")}><UsersRound/> Team review</button>
  </div>;
}

export function PlanReview({ review, date, expanded = false, previous = false }: {
  review: ReturnType<typeof inspectPlan>; date: string; expanded?: boolean; previous?: boolean;
}) {
  const { allocation, forecast, check } = review;
  const { ticket, shares, approvals } = allocation;
  const { cost, recorded, limit } = forecast.input;
  const team = review.mode === "team";
  const month = months[Number(date.slice(5, 7)) - 9];
  const caption = previous ? "Earlier forecast" : check.issues.length ? "Proposed forecast" : month + " after recording";
  return <details className="plan-review" open={expanded}>
    <summary>
      <GitBranch/><span>{team ? "Team handoff" : "Buddy’s plan"}
        <span className="small">{caption} · {marginText(forecast.remaining)}</span>
      </span><ChevronDown/>
    </summary>
    <div className="plan-details small">
      <p><strong>{team ? "Split coordinator" : "Split"}</strong>
        {ticket.payer} paid {money(ticket.cents)}. Dana takes {money(shares.Dana)} and Cory takes {money(shares.Cory)}.{" "}
        {rules[ticket.rule]} {team && <>The reviewer receives a total of {money(cost)}.</>}</p>
      <p><strong>{team ? "Budget reviewer" : "Budget"}</strong>
        {money(recorded)} recorded plus {money(cost)} comes to {money(recorded + cost)} of {money(limit)}.</p>
      <p className={check.issues.length ? "attention" : undefined}><strong>{team ? "Independent check" : "Approval check"}</strong>
        {check.issues.length ? check.issues.map(issue => issue.message).join(" ") :
          <>The shares add up. The {approvals.length} requested approvals match the rule. The forecast uses the {money(check.source.limit)} limit.</>}</p>
      <span className="muted">{team ? "These roles are simulated. Only the total and monthly figures go to the budget reviewer." :
        "One simulated assistant prepares the plan."}</span>
    </div>
  </details>;
}
