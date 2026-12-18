"use client";

import { useEffect, useState } from "react";
import {
  CalendarDays, ChevronDown, CircleAlert, GraduationCap, History, LayoutGrid, Plus,
  ReceiptText, RotateCcw, ShieldCheck, UsersRound, X,
} from "lucide-react";
import { Avatar, Brand } from "./Art";
import { About, AddExpense, Dialog, EditBudget, ExpenseDialog } from "./Dialogs";
import { PracticePanel } from "./PracticePanel";
import { practiceKey } from "./practice";
import { Assistant } from "./BuddyPanel";
import { Budget, ExpenseList, OverviewCard, Replay, Roommates } from "./Views";
import { apply, initialLedger, inPeriod, months, periodKeys, periodLabel, restore, storageKey, type Action, type Expense, type Month, type Rule } from "./ledger";
import "./dashboard.css";

const navigation = { Overview: LayoutGrid, Expenses: ReceiptText, Roommates: UsersRound, Replay: History, Practice: GraduationCap };
type View = keyof typeof navigation;
type Modal = "about" | "add" | "budget" | "reset" | { expense: string; rule?: Rule } | null;

export default function Dashboard({ offline = false, modelAvailable = false }: { offline?: boolean; modelAvailable?: boolean }) {
  const [useModel, setUseModel] = useState(false);
  const [ledger, setLedger] = useState(initialLedger);
  const [view, setView] = useState<View>("Overview");
  const [period, setPeriod] = useState<Month | "2026">("2026-12");
  const [replayFrom, setReplayFrom] = useState(-1);
  const [round, setRound] = useState(0);
  const [modal, setModal] = useState<Modal>(null);
  const [notice, setNotice] = useState("");
  const [storage, setStorage] = useState<"loading" | "ready" | "memory" | "invalid" | "changed">("loading");
  const expenses = inPeriod(ledger.expenses, period);
  const selected = modal && typeof modal === "object" ? ledger.expenses.find(e => e.id === modal.expense) : null;

  const decision = selected ? ledger.steps.findLastIndex(s => s.id === selected.id || s.id === selected.series) : -1;

  useEffect(() => {
    let raw;
    try {
      raw = window.localStorage.getItem(storageKey);
    } catch {
      setStorage("memory");
      return;
    }
    try {
      setLedger(restore(raw));
      setStorage("ready");
    } catch {
      setStorage("invalid");
    }
    function changed(event: StorageEvent) {
      if (event.key === storageKey || event.key === null) setStorage("changed");
    }
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, []);

  function show(next: View, from = ledger.steps.length - 1) {
    if (next === "Replay") setReplayFrom(from);
    setView(next);
    setNotice("");
    setModal(null);
    window.scrollTo(0, 0);
  }
  function close() { setModal(null); }
  function open(expense: Expense, rule?: Rule) { setModal({ expense: expense.id, rule }); }

  function dispatch(action: Action) {
    if (storage === "loading" || storage === "changed") return;
    const updated = apply(ledger, action);
    if (updated === ledger) return;
    if (storage === "ready") {
      try { window.localStorage.setItem(storageKey, JSON.stringify(updated.actions)); }
      catch { setStorage("memory"); }
    }
    setLedger(updated);
    if (view === "Replay") setReplayFrom(updated.steps.length - 1);
    setNotice("");
    if (action.type === "approval" || action.type === "draft" || action.type === "refresh") return;
    close();
    if (view === "Replay") setView("Overview");
    if (action.type === "record") {
      const bill = updated.expenses.find(e => e.id === ledger.draft?.id);
      if (bill && !bill.date.startsWith(period)) setPeriod(bill.date.slice(0, 7) as Month);
    }
    if (action.type === "add") {
      setPeriod(action.expense.date.slice(0, 7) as Month);
      setView("Overview");
    }
    setNotice(updated.steps.at(-1)!.title);
  }

  function reset() {
    try {
      window.localStorage.removeItem(storageKey);
      setStorage("ready");
    } catch { setStorage("memory"); }
    try { window.sessionStorage.removeItem(practiceKey); } catch { /* Tab storage unavailable */ }
    setLedger(initialLedger());
    setUseModel(false);
    setRound(value => value + 1);
    setPeriod("2026-12");
    show("Overview");
    setNotice("Demo reset");
  }
  const periodName = periodLabel(period);
  return <div className="apartment">
    <header className="site-header">
      <div className="container toolbar">
        <button aria-label="BursarBuddy home" className="brand-button" onClick={() => show("Overview")}><Brand/></button>
        <nav aria-label="Workspace">
          {(Object.keys(navigation) as View[]).map(name => {
            const Icon = navigation[name];
            return <button key={name} aria-current={view === name ? "page" : undefined} onClick={() => show(name)}>
              <Icon/>{name}
            </button>;
          })}
        </nav>
        <button className="profile" onClick={() => setModal("about")} aria-label="Demo information and settings">
          <span><ShieldCheck/> Local demo</span><Avatar name="Dana"/><ChevronDown/>
        </button>
      </div>
    </header>
    <main className="container">
      <div className="heading">
        <h1>{view === "Practice" ? "Review a handoff" : "Apartment 4B"}</h1>
        {view !== "Practice" && <div className="actions">
          {view !== "Replay" && <label className="period">
            <CalendarDays/>{periodName}<ChevronDown/>
            <select aria-label="Spending period" value={period} onChange={e => { setPeriod(e.target.value as typeof period); setNotice(""); }}>
              {months.map((month,i) => <option key={month} value={periodKeys[i]}>{month} 2026</option>)}
              <option value="2026">Fall semester</option>
            </select>
          </label>}
          {view === "Replay" ? <button className="secondary" onClick={() => setModal("reset")}><RotateCcw/> Reset demo</button> :
            <button className="primary" onClick={() => setModal("add")}><Plus/> Add expense</button>}
        </div>}
      </div>
      {storage !== "ready" && storage !== "loading" && <div className="storage" role="alert"><CircleAlert/>
        {storage === "changed" ? "This demo changed in another tab. Reload to see its latest state." :
          storage === "invalid" ? "Saved activity could not be read. Changes are temporary until you reset the demo." :
          "Storage is unavailable. This session may not survive a reload."}
        {storage === "changed" && <button className="text-button" onClick={() => window.location.reload()}>Reload</button>}
      </div>}
      {view === "Practice" ? <PracticePanel back={() => show("Overview")}/> :
      <div className="workspace" inert={storage === "loading" || storage === "changed"}>
        <div className="column">
          {view === "Overview" && <OverviewCard expenses={expenses}/>}
          {(view === "Overview" || view === "Expenses") &&
            <ExpenseList key={view} expenses={expenses} draftId={ledger.draft?.id} open={open}
              seeAll={view === "Overview" ? () => show("Expenses") : undefined}/>}
          {view === "Roommates" && <Roommates expenses={expenses}/>}
          {view === "Replay" && <Replay key={replayFrom + "-" + ledger.actions.length}
            start={replayFrom} ledger={ledger} back={() => show("Overview")}/>}
        </div>
        <div className="column">
          <Assistant key={period + round} period={period} expenses={expenses} ledger={ledger} open={open}
            model={useModel} chooseMode={!offline && modelAvailable ? setUseModel : undefined} replay={() => show("Replay")}/>
          {view === "Overview" && <Budget period={period} expenses={expenses} budgets={ledger.budgets} edit={() => setModal("budget")}/>}
        </div>
      </div>}
      <footer className="page-footer">
        <span><ShieldCheck/> Deliberately vulnerable training app · Use fictional data only</span>
        <button className="text-button" onClick={() => setModal("reset")}><RotateCcw/> Reset demo</button>
      </footer>
    </main>
    {notice && <div className="toast" role="status"><strong>{notice}</strong>
      {ledger.steps.length > 0 && <button onClick={() => show("Replay")}>View replay</button>}
      <button onClick={() => setNotice("")} aria-label="Dismiss notification"><X/></button></div>}
    {modal === "about" && <About offline={offline} reset={() => setModal("reset")} close={close}/>}
    {modal === "add" && <AddExpense save={dispatch} close={close} period={period}/>}
    {modal === "budget" && period !== "2026" && <EditBudget current={ledger.budgets[period]} month={periodName} close={close}
      save={cents => dispatch({ type: "budget", month: period, cents })}/>}
    {modal === "reset" && <Dialog title="Reset Apartment 4B?" close={close}>
      <div className="stack">
        <p>This removes your demo entries, approvals, replay history and this tab’s practice results from this browser and restores the original semester.</p>
        <footer><button className="secondary" onClick={close}>Keep progress</button>
          <button className="primary" onClick={reset}>Reset demo</button></footer>
      </div>
    </Dialog>}
    {selected && modal && typeof modal === "object" && <ExpenseDialog key={selected.id} expense={selected} ledger={ledger} initialRule={modal.rule}
      dispatch={dispatch} close={close} resume={() => setModal({ expense: ledger.draft!.id })}
      replay={decision >= 0 ? () => show("Replay", decision) : undefined}/>}
  </div>;
}
