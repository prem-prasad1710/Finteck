"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { CalendarDays, Check, ChevronRight, Download, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { calculateDebtPayoff, calculateGoalPlan, calculateMonthlyPayment } from "@/lib/finance/projections";
import {
  formatMinorUnits,
  parseMoneyToMinorUnits,
  parsePercentageToTenThousandths,
} from "@/lib/finance/money";

type Section =
  | "My Money" | "Safe to Spend" | "Financial Forecast" | "Future Simulator"
  | "Financial Goals" | "Debt Manager" | "Bills & Subscriptions"
  | "Financial Insights" | "Reports" | "Family Finance" | "Settings";
type RecordData = Record<string, unknown> & { id: string; name: string };
type Profile = {
  monthlyIncome: string;
  currentBalance: string;
  fixedObligations: string;
  essentialExpenses: string;
  savingsCommitment: string;
  plannedExpenses: string;
  paydayDay: number;
};
type Forecast = {
  points: { days: number; balance: string }[];
  netMonthly: string;
  lowBalanceDay: number | null;
  assumptions: string[];
  confidence: string;
};

const resourceFor: Partial<Record<Section, string>> = {
  "Financial Goals": "goals",
  "Bills & Subscriptions": "bills",
  "Debt Manager": "loans",
  "Future Simulator": "scenarios",
};
const emptyProfile: Profile = {
  monthlyIncome: "0",
  currentBalance: "0",
  fixedObligations: "0",
  essentialExpenses: "0",
  savingsCommitment: "0",
  plannedExpenses: "0",
  paydayDay: 1,
};
const formatMoney = (value: string | number) => new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
}).format(Number(value) || 0);

function monthsUntil(dateValue: unknown) {
  if (typeof dateValue !== "string" || !dateValue) return null;
  const date = new Date(`${dateValue}T00:00:00`);
  const today = new Date();
  return Math.max(1, (date.getFullYear() - today.getFullYear()) * 12 + date.getMonth() - today.getMonth());
}

export function ProductWorkspace({
  section,
  signedIn,
  safeToSpend,
  onSaveProfile,
  onToggleTheme,
  onSignIn,
}: {
  section: Section;
  signedIn: boolean;
  safeToSpend: { monthlyBudget: string; safeToSpend: string; dailyAllowance: string; weeklyAllowance: string; daysUntilPayday: number } | null;
  onSaveProfile: (profile: Profile) => Promise<void>;
  onToggleTheme: () => void;
  onSignIn: () => void;
}) {
  const resource = resourceFor[section];
  const [records, setRecords] = useState<RecordData[]>([]);
  const [profile, setProfile] = useState<Profile>(emptyProfile);
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [incomeAndSpend, setIncomeAndSpend] = useState<{ income: string; expenses: string; savings: string; categories: { category: string; amount: string }[] } | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [scenario, setScenario] = useState({ purchaseAmount: "80000", upfrontPayment: "0", annualInterestRate: "12", termMonths: 12 });
  const [goal, setGoal] = useState({ name: "", targetAmount: "", savedAmount: "0", targetDate: "", monthlyContribution: "0" });
  const [bill, setBill] = useState({ name: "", category: "Utilities", amount: "", dueDay: "1" });
  const [loan, setLoan] = useState({ name: "", outstandingPrincipal: "", annualInterestRate: "12", monthlyPayment: "", nextDueDate: "" });
  const [repaymentStrategy, setRepaymentStrategy] = useState<"snowball" | "avalanche">("avalanche");
  const [extraDebtPayment, setExtraDebtPayment] = useState("0");

  const load = useCallback(async (signal?: AbortSignal) => {
    if (!signedIn) return;
    try {
      const requests: Promise<Response>[] = [];
      if (resource) requests.push(fetch(`/api/finance/${resource}`, { cache: "no-store", signal }));
      if (section === "My Money" || section === "Settings") requests.push(fetch("/api/finance/profile", { cache: "no-store", signal }));
      if (section === "Financial Forecast") requests.push(fetch("/api/finance/forecast", { cache: "no-store", signal }));
      if (section === "Reports" || section === "Financial Insights") requests.push(fetch("/api/finance/overview", { cache: "no-store", signal }));
      const responses = await Promise.all(requests);
      setError("");
      for (const response of responses) {
        const data = await response.json();
        if (!response.ok) {
          if (response.status === 409 && section === "Financial Forecast") {
            setForecast(null);
            continue;
          }
          throw new Error(data.error ?? "Unable to load your financial information.");
        }
        if (resource && response.url.includes(`/finance/${resource}`)) setRecords(data.records ?? []);
        else if (response.url.includes("/finance/profile")) setProfile(data.profile ?? emptyProfile);
        else if (response.url.includes("/finance/forecast")) setForecast(data);
        else if (response.url.includes("/finance/overview")) setIncomeAndSpend(data);
      }
    } catch (reason) {
      if (reason instanceof DOMException && reason.name === "AbortError") return;
      setError(reason instanceof Error ? reason.message : "Unable to load your financial information.");
    }
  }, [resource, section, signedIn]);

  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(() => load(controller.signal));
    return () => controller.abort();
  }, [load]);

  async function saveRecord(event: FormEvent<HTMLFormElement>, body: object) {
    event.preventDefault();
    if (!resource) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/finance/${resource}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to save this record.");
      setRecords((current) => [data.record, ...current]);
      if (section === "Financial Goals") setGoal({ name: "", targetAmount: "", savedAmount: "0", targetDate: "", monthlyContribution: "0" });
      if (section === "Bills & Subscriptions") setBill({ name: "", category: "Utilities", amount: "", dueDay: "1" });
      if (section === "Debt Manager") setLoan({ name: "", outstandingPrincipal: "", annualInterestRate: "12", monthlyPayment: "", nextDueDate: "" });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to save this record.");
    } finally {
      setBusy(false);
    }
  }

  async function updateRecord(id: string, patch: object) {
    setError("");
    const response = await fetch(`/api/finance/${resource}/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? "Unable to update this record.");
    setRecords((current) => current.map((record) => record.id === id ? data.record : record));
  }

  async function removeRecord(id: string) {
    if (!resource || !window.confirm("Delete this record? This cannot be undone.")) return;
    setError("");
    const response = await fetch(`/api/finance/${resource}/${id}`, { method: "DELETE" });
    const data = response.status === 204 ? {} : await response.json();
    if (!response.ok) {
      setError(data.error ?? "Unable to delete this record.");
      return;
    }
    setRecords((current) => current.filter((record) => record.id !== id));
  }

  const simulation = useMemo(() => {
    try {
      const purchase = parseMoneyToMinorUnits(scenario.purchaseAmount);
      const upfront = parseMoneyToMinorUnits(scenario.upfrontPayment);
      if (upfront > purchase) return { error: "Upfront payment cannot exceed the purchase amount." };
      const monthly = calculateMonthlyPayment({
        principalPaise: purchase - upfront,
        annualRateTenThousandths: parsePercentageToTenThousandths(scenario.annualInterestRate),
        termMonths: scenario.termMonths,
      });
      return { monthly: formatMinorUnits(monthly), total: formatMinorUnits(monthly * BigInt(scenario.termMonths) + upfront) };
    } catch {
      return { error: "Enter a valid purchase and upfront amount." };
    }
  }, [scenario]);
  const extraDebtPaymentPaise = useMemo(() => {
    try {
      return parseMoneyToMinorUnits(extraDebtPayment || "0");
    } catch {
      return null;
    }
  }, [extraDebtPayment]);
  const monthlyBillTotal = useMemo(() => {
    try {
      return records.filter((record) => record.active).reduce(
        (total, record) => total + parseMoneyToMinorUnits(String(record.amount)),
        0n,
      );
    } catch {
      return null;
    }
  }, [records]);

  const headingCopy: Record<Section, string> = {
    "My Money": "A clear view of your saved financial profile and current month.",
    "Safe to Spend": "A conservative spending guide built from your plan and recorded activity.",
    "Financial Forecast": "A transparent projection based on your saved plan and recent expenses.",
    "Future Simulator": "Compare the monthly impact of a purchase before committing.",
    "Financial Goals": "Track your savings targets and the contribution needed to reach them.",
    "Debt Manager": "Understand repayment timelines with deterministic interest calculations.",
    "Bills & Subscriptions": "Keep recurring payments and due dates in one place.",
    "Financial Insights": "Explore spending patterns from your recorded transactions.",
    Reports: "Review recorded income and spending without sample-data estimates.",
    "Family Finance": "Shared household accounts are not enabled for this workspace yet.",
    Settings: "Manage your monthly plan, appearance, and account data.",
  };

  return (
    <>
      <header className="page-heading">
        <div><p className="eyebrow">YOUR FINANCIAL WORKSPACE</p><h1>{section}</h1><p className="page-subtitle">{headingCopy[section]}</p></div>
        {section === "Future Simulator" ? <span className="local-only-badge"><ShieldCheck size={14} /> Private simulation</span> : null}
      </header>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      {!signedIn ? (
        <section className="panel data-gate"><ShieldCheck size={22} /><h2>Your real financial data stays private.</h2><p>Sign in to save records and see calculations based on your own information. Demo figures are not used in this workspace.</p><button className="primary-button" onClick={onSignIn}>Sign in to continue</button></section>
      ) : (
        <section className="product-workspace">
          {section === "Financial Goals" ? <>
            <section className="panel"><div className="panel-heading"><div><h2>Create a savings goal</h2><p>Set a target and review a contribution plan.</p></div></div>
              <form className="record-form" onSubmit={(event) => saveRecord(event, { ...goal, targetDate: goal.targetDate || null })}>
                <label>Goal name<input required maxLength={120} value={goal.name} onChange={(event) => setGoal({ ...goal, name: event.target.value })} /></label>
                <label>Target amount (₹)<input required type="number" min="0.01" step="0.01" value={goal.targetAmount} onChange={(event) => setGoal({ ...goal, targetAmount: event.target.value })} /></label>
                <label>Already saved (₹)<input required type="number" min="0" step="0.01" value={goal.savedAmount} onChange={(event) => setGoal({ ...goal, savedAmount: event.target.value })} /></label>
                <label>Monthly contribution (₹)<input required type="number" min="0" step="0.01" value={goal.monthlyContribution} onChange={(event) => setGoal({ ...goal, monthlyContribution: event.target.value })} /></label>
                <label>Target date<input type="date" value={goal.targetDate} onChange={(event) => setGoal({ ...goal, targetDate: event.target.value })} /></label>
                <button className="primary-button" disabled={busy}><Plus size={15} /> Save goal</button>
              </form>
            </section>
            <div className="record-list">{records.map((record) => {
              const plan = calculateGoalPlan({
                targetPaise: parseMoneyToMinorUnits(String(record.targetAmount)),
                savedPaise: parseMoneyToMinorUnits(String(record.savedAmount)),
                monthlyContributionPaise: parseMoneyToMinorUnits(String(record.monthlyContribution)),
                monthsRemaining: monthsUntil(record.targetDate),
              });
              return <article className="panel record-card" key={record.id}>
                <div className="record-heading"><div><h2>{record.name}</h2><p>{formatMoney(String(record.savedAmount))} of {formatMoney(String(record.targetAmount))}</p></div><button className="icon-button danger-action" aria-label={`Delete ${record.name}`} onClick={() => void removeRecord(record.id)}><Trash2 size={16} /></button></div>
                <div className="progress-track"><span style={{ width: `${Math.min(100, plan.progressPercent)}%` }} /></div>
                <div className="record-meta"><span>{Math.min(100, plan.progressPercent)}% complete</span><span>{plan.achievable ? `Suggested ${formatMoney(plan.recommendedMonthly)}/month` : "Contribution may need to increase"}</span></div>
                <div className="inline-edit"><label>Update saved amount<input aria-label={`Saved amount for ${record.name}`} type="number" min="0" step="0.01" defaultValue={String(record.savedAmount)} onBlur={(event) => { if (event.target.value !== record.savedAmount) void updateRecord(record.id, { savedAmount: event.target.value }).catch((reason) => setError(reason.message)); }} /></label><small>{record.targetDate ? `Target ${record.targetDate}` : "No target date"}</small></div>
              </article>;
            })}</div>
          </> : null}

          {section === "Bills & Subscriptions" ? <>
            <section className="panel"><div className="panel-heading"><div><h2>Recurring payment plan</h2><p>Estimated monthly total: {monthlyBillTotal === null ? "Check amount values" : formatMoney(formatMinorUnits(monthlyBillTotal))} · payments are never initiated by PaisaPilot.</p></div></div>
              <form className="record-form" onSubmit={(event) => saveRecord(event, { ...bill, amount: bill.amount, dueDay: Number(bill.dueDay), active: true })}>
                <label>Payment name<input required maxLength={120} value={bill.name} onChange={(event) => setBill({ ...bill, name: event.target.value })} /></label>
                <label>Category<select value={bill.category} onChange={(event) => setBill({ ...bill, category: event.target.value })}>{["Housing", "Utilities", "EMI", "Entertainment", "Education", "Healthcare", "Other"].map((item) => <option key={item}>{item}</option>)}</select></label>
                <label>Amount (₹)<input required type="number" min="0.01" step="0.01" value={bill.amount} onChange={(event) => setBill({ ...bill, amount: event.target.value })} /></label>
                <label>Due day<input required type="number" min="1" max="31" value={bill.dueDay} onChange={(event) => setBill({ ...bill, dueDay: event.target.value })} /></label>
                <button className="primary-button" disabled={busy}><Plus size={15} /> Add payment</button>
              </form>
            </section>
            <div className="record-list">{records.map((record) => <article className="panel record-card" key={record.id}>
              <div className="record-heading"><div><h2>{record.name}</h2><p>{String(record.category)} · Due day {String(record.dueDay)}</p></div><strong>{formatMoney(String(record.amount))}</strong></div>
              <div className="record-actions"><button className="secondary-button" onClick={() => void updateRecord(record.id, { active: !record.active }).catch((reason) => setError(reason.message))}>{record.active ? "Pause tracking" : "Resume tracking"}</button><button className="icon-button danger-action" aria-label={`Delete ${record.name}`} onClick={() => void removeRecord(record.id)}><Trash2 size={16} /></button></div>
            </article>)}</div>
          </> : null}

          {section === "Debt Manager" ? <>
            <section className="panel"><div className="panel-heading"><div><h2>Repayment planner</h2><p>Choose an order for extra payments; lender minimums remain unchanged.</p></div></div>
              <div className="debt-planner-controls"><label>Strategy<select value={repaymentStrategy} onChange={(event) => setRepaymentStrategy(event.target.value as "snowball" | "avalanche")}><option value="avalanche">Avalanche · highest rate first</option><option value="snowball">Snowball · smallest balance first</option></select></label><label>Extra monthly amount (₹)<input type="number" min="0" step="0.01" value={extraDebtPayment} onChange={(event) => setExtraDebtPayment(event.target.value)} /></label></div>
              {extraDebtPaymentPaise === null ? <p className="form-error">Enter an amount with at most two decimal places.</p> : null}
            </section>
            <section className="panel"><div className="panel-heading"><div><h2>Add a debt</h2><p>Use your lender’s stated balance, rate, and monthly payment.</p></div></div>
              <form className="record-form" onSubmit={(event) => saveRecord(event, { ...loan, nextDueDate: loan.nextDueDate || null })}>
                <label>Debt name<input required maxLength={120} value={loan.name} onChange={(event) => setLoan({ ...loan, name: event.target.value })} /></label>
                <label>Outstanding (₹)<input required type="number" min="0" step="0.01" value={loan.outstandingPrincipal} onChange={(event) => setLoan({ ...loan, outstandingPrincipal: event.target.value })} /></label>
                <label>Annual rate (%)<input required type="number" min="0" max="100" step="0.0001" value={loan.annualInterestRate} onChange={(event) => setLoan({ ...loan, annualInterestRate: event.target.value })} /></label>
                <label>Monthly payment (₹)<input required type="number" min="0" step="0.01" value={loan.monthlyPayment} onChange={(event) => setLoan({ ...loan, monthlyPayment: event.target.value })} /></label>
                <label>Next due date<input type="date" value={loan.nextDueDate} onChange={(event) => setLoan({ ...loan, nextDueDate: event.target.value })} /></label>
                <button className="primary-button" disabled={busy}><Plus size={15} /> Add debt</button>
              </form>
            </section>
            <div className="record-list">{[...records].sort((left, right) => repaymentStrategy === "snowball"
              ? parseMoneyToMinorUnits(String(left.outstandingPrincipal)) > parseMoneyToMinorUnits(String(right.outstandingPrincipal)) ? 1 : -1
              : parsePercentageToTenThousandths(String(left.annualInterestRate)) < parsePercentageToTenThousandths(String(right.annualInterestRate)) ? 1 : -1,
            ).map((record, priority) => {
              const additionalPayment = priority === 0 ? extraDebtPaymentPaise ?? 0n : 0n;
              const plan = calculateDebtPayoff({
                principalPaise: parseMoneyToMinorUnits(String(record.outstandingPrincipal)),
                annualRateTenThousandths: parsePercentageToTenThousandths(String(record.annualInterestRate)),
                monthlyPaymentPaise: parseMoneyToMinorUnits(String(record.monthlyPayment)) + additionalPayment,
              });
              return <article className="panel record-card" key={record.id}>
                <div className="record-heading"><div><h2>{record.name}</h2><p>Balance {formatMoney(String(record.outstandingPrincipal))}</p></div><button className="icon-button danger-action" aria-label={`Delete ${record.name}`} onClick={() => void removeRecord(record.id)}><Trash2 size={16} /></button></div>
                <div className="record-meta"><span>Priority {priority + 1} · {String(record.annualInterestRate)}% annual interest</span><span>{formatMoney(String(record.monthlyPayment))}{additionalPayment ? ` + ${formatMoney(formatMinorUnits(additionalPayment))}` : ""}/month</span></div>
                <p className="record-outcome">{plan.impossible ? "Payment does not cover the estimated interest. Review the lender statement." : `Estimated payoff in ${plan.months} months · ${formatMoney(plan.totalInterest ?? "0")} total interest`}</p>
                <div className="inline-edit">
                  <label>Balance<input aria-label={`Outstanding balance for ${record.name}`} type="number" min="0" step="0.01" defaultValue={String(record.outstandingPrincipal)} onBlur={(event) => { if (event.target.value !== record.outstandingPrincipal) void updateRecord(record.id, { outstandingPrincipal: event.target.value }).catch((reason) => setError(reason.message)); }} /></label>
                  <label>Minimum payment<input aria-label={`Monthly payment for ${record.name}`} type="number" min="0" step="0.01" defaultValue={String(record.monthlyPayment)} onBlur={(event) => { if (event.target.value !== record.monthlyPayment) void updateRecord(record.id, { monthlyPayment: event.target.value }).catch((reason) => setError(reason.message)); }} /></label>
                </div>
              </article>;
            })}</div>
          </> : null}

          {section === "Future Simulator" ? <>
            <section className="panel"><div className="panel-heading"><div><h2>Purchase and EMI estimate</h2><p>Uses integer-paise amortization math; verify lender fees and terms.</p></div></div>
              <div className="record-form">
                <label>Purchase amount (₹)<input type="number" min="0.01" step="0.01" value={scenario.purchaseAmount} onChange={(event) => setScenario({ ...scenario, purchaseAmount: event.target.value })} /></label>
                <label>Upfront payment (₹)<input type="number" min="0" step="0.01" value={scenario.upfrontPayment} onChange={(event) => setScenario({ ...scenario, upfrontPayment: event.target.value })} /></label>
                <label>Annual interest (%)<input type="number" min="0" max="100" step="0.01" value={scenario.annualInterestRate} onChange={(event) => setScenario({ ...scenario, annualInterestRate: event.target.value })} /></label>
                <label>Term (months)<input type="number" min="1" max="600" value={scenario.termMonths} onChange={(event) => setScenario({ ...scenario, termMonths: Number(event.target.value) })} /></label>
              </div>
              <div className="scenario-result"><div><strong>{simulation.error ?? `${formatMoney(simulation.monthly ?? "0")} / month`}</strong><p>Total estimated outlay: {formatMoney(simulation.total ?? "0")}. This estimate excludes fees and lender-specific rounding.</p></div></div>
              <form onSubmit={(event) => saveRecord(event, { name: `Purchase · ${new Intl.NumberFormat("en-IN").format(Number(scenario.purchaseAmount))}`, inputs: scenario })}><button className="primary-button" disabled={busy || Boolean(simulation.error)}><Plus size={15} /> Save scenario</button></form>
            </section>
            <div className="record-list">{records.map((record) => {
              const inputs = record.inputs as { purchaseAmount: string; upfrontPayment: string; annualInterestRate: string; termMonths: number };
              return <article className="panel record-card" key={record.id}><div className="record-heading"><div><h2>{record.name}</h2><p>{inputs.termMonths} month term · {inputs.annualInterestRate}% annual</p></div><button className="icon-button danger-action" aria-label={`Delete ${record.name}`} onClick={() => void removeRecord(record.id)}><Trash2 size={16} /></button></div><p className="record-outcome">{formatMoney(inputs.purchaseAmount)} purchase · {formatMoney(calculateMonthlyPayment({ principalPaise: parseMoneyToMinorUnits(inputs.purchaseAmount) - parseMoneyToMinorUnits(inputs.upfrontPayment), annualRateTenThousandths: parsePercentageToTenThousandths(inputs.annualInterestRate), termMonths: inputs.termMonths }).toString())}/month</p></article>;
            })}</div>
          </> : null}

          {section === "Financial Forecast" ? <ForecastPanel forecast={forecast} profile={profile} onOpenSettings={() => window.dispatchEvent(new CustomEvent("paisapilot:navigate", { detail: "Settings" }))} /> : null}
          {section === "Safe to Spend" ? <section className="panel detail-panel"><h2>Your discretionary plan</h2><p>Safe to Spend subtracts fixed obligations, essentials, savings, planned costs, and recorded discretionary expenses from your stated income.</p>
            {safeToSpend ? <div className="forecast-stats"><Stat label="Remaining safe amount" value={formatMoney(safeToSpend.safeToSpend)} /><Stat label="Daily guide" value={formatMoney(safeToSpend.dailyAllowance)} /><Stat label="Weekly guide" value={formatMoney(safeToSpend.weeklyAllowance)} /><Stat label="Days until payday" value={String(safeToSpend.daysUntilPayday)} /></div> : <p>Add monthly income and commitments in Settings to calculate your estimate.</p>}
            <p className="data-note">This budget is not an account balance. Unrecorded spending is excluded and can change what is safe to spend.</p>
          </section> : null}
          {section === "My Money" ? <section className="panel detail-panel"><h2>Saved financial profile</h2><div className="forecast-stats"><Stat label="Current balance" value={formatMoney(profile.currentBalance)} /><Stat label="Monthly income" value={formatMoney(profile.monthlyIncome)} /><Stat label="Fixed obligations" value={formatMoney(profile.fixedObligations)} /><Stat label="Essentials and savings" value={formatMoney((Number(profile.essentialExpenses) + Number(profile.savingsCommitment)).toFixed(2))} /></div><p className="data-note">Update these amounts in Settings. Transactions are based only on what you record; no bank is connected.</p></section> : null}
          {section === "Reports" ? <section className="panel detail-panel"><h2>Recorded this month</h2><div className="forecast-stats"><Stat label="Income" value={formatMoney(incomeAndSpend?.income ?? 0)} /><Stat label="Expenses" value={formatMoney(incomeAndSpend?.expenses ?? 0)} /><Stat label="Net" value={formatMoney(incomeAndSpend?.savings ?? 0)} /></div><p className="data-note">Totals are from saved transactions for the current month only.</p><a className="secondary-button" href="/api/account"><Download size={15} /> Export all account data</a></section> : null}
          {section === "Financial Insights" ? <section className="panel detail-panel"><h2>Expense categories this month</h2>{incomeAndSpend?.categories.length ? <div className="insight-category-list">{incomeAndSpend.categories.map((row) => <div key={row.category}><span>{row.category}</span><strong>{formatMoney(row.amount)}</strong></div>)}</div> : <p>No expenses have been recorded this month.</p>}<p className="data-note">Category totals are descriptive, not a comparison or recommendation. Add older transactions for richer trends.</p></section> : null}
          {section === "Settings" ? <SettingsPanel profile={profile} setProfile={setProfile} onSaveProfile={onSaveProfile} onToggleTheme={onToggleTheme} onSignIn={onSignIn} /> : null}
          {section === "Family Finance" ? <section className="panel detail-panel"><h2>Private by default</h2><p>Family workspaces and shared access are not enabled yet. Your individual records remain private, and this page does not imply that another person can see them.</p><p className="data-note">Do not add another person’s financial information to this personal account.</p></section> : null}
          {resource && records.length === 0 ? <p className="empty-note">No saved records yet. Add one above to get started.</p> : null}
        </section>
      )}
    </>
  );
}

function ForecastPanel({ forecast, profile, onOpenSettings }: { forecast: Forecast | null; profile: Profile; onOpenSettings: () => void }) {
  if (!forecast) return <section className="panel detail-panel"><h2>Set up a baseline first</h2><p>Add your monthly income, balance, and commitments in Settings to calculate a projection.</p><button className="text-button" onClick={onOpenSettings}>Open Settings <ChevronRight size={14} /></button></section>;
  return <section className="panel detail-panel"><div className="panel-heading"><div><h2>Projected account balance</h2><p>Starting from {formatMoney(profile.currentBalance)} · {forecast.confidence}</p></div><span className="period-label"><CalendarDays size={14} /> 90-day view</span></div>
    <div className="forecast-stats">{forecast.points.map((point) => <Stat key={point.days} label={`In ${point.days} days`} value={formatMoney(point.balance)} />)}</div>
    <div className="forecast-bars">{forecast.points.map((point) => <div key={point.days}><span>{point.days}d</span><i><em style={{ width: `${Math.max(3, Math.min(100, (Number(point.balance) / Math.max(1, Number(profile.currentBalance) * 1.5)) * 100))}%` }} /></i><strong>{formatMoney(point.balance)}</strong></div>)}</div>
    {forecast.lowBalanceDay ? <p className="form-error">The projection falls below zero in about {forecast.lowBalanceDay} days. This is an estimate, not a guarantee.</p> : null}
    <p className="data-note">Estimated net monthly cash flow: {formatMoney(forecast.netMonthly)}. No guaranteed outcome.</p>
    <ul className="assumptions-list">{forecast.assumptions.map((item) => <li key={item}>{item}</li>)}</ul>
  </section>;
}

function Stat({ label, value }: { label: string; value: string }) {
  return <article className="summary-card"><span className="summary-label">{label}</span><strong>{value}</strong></article>;
}

function SettingsPanel({
  profile,
  setProfile,
  onSaveProfile,
  onToggleTheme,
  onSignIn,
}: {
  profile: Profile;
  setProfile: (profile: Profile) => void;
  onSaveProfile: (profile: Profile) => Promise<void>;
  onToggleTheme: () => void;
  onSignIn: () => void;
}) {
  const [message, setMessage] = useState("");
  async function save(event: FormEvent) {
    event.preventDefault();
    setMessage("");
    try {
      await onSaveProfile(profile);
      setMessage("Financial plan saved.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to save your plan.");
    }
  }
  return <section className="panel detail-panel"><h2>Your monthly plan</h2>
    <form className="record-form settings-record-form" onSubmit={save}>
      {([["monthlyIncome", "Monthly income"], ["currentBalance", "Current balance"], ["fixedObligations", "Fixed obligations"], ["essentialExpenses", "Essential expenses"], ["savingsCommitment", "Savings commitment"], ["plannedExpenses", "Other planned expenses"]] as const).map(([field, label]) => <label key={field}>{label} (₹)<input aria-label={label} type="number" min="0" step="0.01" value={profile[field]} onChange={(event) => setProfile({ ...profile, [field]: event.target.value })} required /></label>)}
      <button className="primary-button">Save financial plan</button>
    </form>
    {message ? <p className="data-note" role="status">{message}</p> : null}
    <div className="settings-options"><div><span><strong>Appearance</strong><small>Toggle light or dark mode</small></span><button className="secondary-button" onClick={onToggleTheme}>Toggle theme</button></div>
      <div><span><strong>Currency</strong><small>Indian Rupee · Financial year April–March</small></span><span className="setting-status"><Check size={14} /> INR</span></div>
      <div><span><strong>Privacy</strong><small>No bank connection or payment execution</small></span><span className="setting-status">Private</span></div></div>
    <div className="settings-account-actions"><a className="secondary-button" href="/api/account"><Download size={15} /> Download my data</a>
      <button className="secondary-button danger-action" onClick={async () => {
        if (!window.confirm("Permanently delete your account and its financial records? This cannot be undone.")) return;
        const response = await fetch("/api/account", { method: "DELETE" });
        if (response.ok) window.location.reload();
        else setMessage("Unable to delete your account. Please try again.");
      }}>Delete account</button></div>
    <button className="text-button" onClick={onSignIn}>Switch account <ChevronRight size={14} /></button>
  </section>;
}
