"use client";

import {
  ArrowDownRight,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Bell,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  CreditCard,
  Download,
  FileChartColumn,
  House,
  LayoutDashboard,
  Lightbulb,
  Menu,
  Moon,
  Plus,
  ReceiptText,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Sun,
  Target,
  Upload,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { ProductWorkspace } from "@/app/product-workspace";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { type FormEvent, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";

type Section =
  | "Overview"
  | "My Money"
  | "Transactions"
  | "Safe to Spend"
  | "Financial Forecast"
  | "Future Simulator"
  | "Financial Goals"
  | "Debt Manager"
  | "Bills & Subscriptions"
  | "AI Money Coach"
  | "Financial Insights"
  | "Reports"
  | "Family Finance"
  | "Settings";

type Transaction = {
  id?: string;
  name: string;
  category: string;
  date: string;
  occurredAt?: string;
  amount: number;
  amountDecimal?: string;
  icon: LucideIcon;
  tone: string;
};

type SessionUser = { id: string; email: string; name: string };
type LiveOverview = {
  income: string;
  expenses: string;
  savings: string;
  categories: { category: string; amount: string }[];
  cashFlow: { month: string; income: string; expenses: string }[];
};
type LiveSafeToSpend = {
  monthlyBudget: string;
  safeToSpend: string;
  dailyAllowance: string;
  weeklyAllowance: string;
  daysUntilPayday: number;
};
type LiveBill = { id: string; name: string; category: string; amount: string; dueDay: number; active: boolean };
type LiveGoal = { id: string; name: string; targetAmount: string; savedAmount: string; targetDate: string | null; monthlyContribution: string };
type FinancialProfile = {
  monthlyIncome: string;
  currentBalance: string;
  fixedObligations: string;
  essentialExpenses: string;
  savingsCommitment: string;
  plannedExpenses: string;
  paydayDay: number;
};

const navigation: { label: string; icon: LucideIcon }[][] = [
  [
    { label: "Overview", icon: LayoutDashboard },
    { label: "My Money", icon: Wallet },
    { label: "Transactions", icon: ArrowLeftRight },
    { label: "Safe to Spend", icon: ShieldCheck },
    { label: "Financial Forecast", icon: FileChartColumn },
  ],
  [
    { label: "Future Simulator", icon: Sparkles },
    { label: "Financial Goals", icon: Target },
    { label: "Debt Manager", icon: CreditCard },
    { label: "Bills & Subscriptions", icon: ReceiptText },
  ],
  [
    { label: "AI Money Coach", icon: Lightbulb },
    { label: "Financial Insights", icon: Sparkles },
    { label: "Reports", icon: FileChartColumn },
  ],
  [
    { label: "Family Finance", icon: House },
    { label: "Settings", icon: Settings },
  ],
];

const transactionsSeed: Transaction[] = [
  { name: "Monthly salary", category: "Income", date: "Today, 9:42 am", amount: 85000, icon: Wallet, tone: "green" },
  { name: "House rent", category: "Housing", date: "Today, 8:16 am", amount: -22000, icon: House, tone: "sand" },
  { name: "Blue Tokai Coffee", category: "Food & drink", date: "Yesterday", amount: -480, icon: ReceiptText, tone: "peach" },
  { name: "Swiggy", category: "Food & drink", date: "Yesterday", amount: -720, icon: ReceiptText, tone: "peach" },
  { name: "Metro card recharge", category: "Transport", date: "18 Jun 2025", amount: -1000, icon: ArrowLeftRight, tone: "blue" },
  { name: "Electricity bill", category: "Utilities", date: "17 Jun 2025", amount: -1850, icon: ReceiptText, tone: "lavender" },
];

const categoryColors = ["#477c6b", "#d0a76e", "#7592b4", "#b58e9b", "#d7d4cb"];
const categoryTones = ["sand", "green", "peach", "blue", "lavender"];
const categoryIcons: Record<string, LucideIcon> = {
  Housing: House,
  Salary: Wallet,
  Transport: ArrowLeftRight,
};

function mapApiTransaction(item: {
  id: string;
  name: string;
  category: string;
  type: "INCOME" | "EXPENSE";
  amount: string;
  occurredAt: string;
}): Transaction {
  const date = new Date(`${item.occurredAt}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const categoryIndex = ["Housing", "Groceries", "Food", "Transport", "Shopping"].indexOf(item.category);
  return {
    id: item.id,
    name: item.name,
    category: item.category,
    date,
    occurredAt: item.occurredAt,
    amount: Number(item.amount) * (item.type === "INCOME" ? 1 : -1),
    amountDecimal: item.amount,
    icon: categoryIcons[item.category] ?? ReceiptText,
    tone: categoryIndex >= 0 ? categoryTones[categoryIndex] : "green",
  };
}

async function fetchAccountData() {
  const [transactionsResponse, overviewResponse, safeToSpendResponse, billsResponse, goalsResponse] = await Promise.all([
    fetch("/api/transactions", { cache: "no-store" }),
    fetch("/api/finance/overview", { cache: "no-store" }),
    fetch("/api/finance/safe-to-spend", { cache: "no-store" }),
    fetch("/api/finance/bills", { cache: "no-store" }),
    fetch("/api/finance/goals", { cache: "no-store" }),
  ]);
  if (!transactionsResponse.ok || !overviewResponse.ok || !billsResponse.ok || !goalsResponse.ok) {
    throw new Error("Unable to load your financial information.");
  }
  const transactionsData = await transactionsResponse.json();
  const overviewData = await overviewResponse.json();
  const safeData = safeToSpendResponse.ok ? await safeToSpendResponse.json() : null;
  const billsData = await billsResponse.json();
  const goalsData = await goalsResponse.json();
  return {
    transactions: transactionsData.transactions.map(mapApiTransaction) as Transaction[],
    overview: overviewData as LiveOverview,
    safeToSpend: safeData as LiveSafeToSpend | null,
    bills: billsData.records as LiveBill[],
    goals: goalsData.records as LiveGoal[],
  };
}

function parseCsv(input: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    if (character === '"' && quoted && input[index + 1] === '"') {
      cell += '"';
      index += 1;
    } else if (character === '"') {
      quoted = !quoted;
    } else if (character === "," && !quoted) {
      row.push(cell);
      cell = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && input[index + 1] === "\n") index += 1;
      row.push(cell);
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += character;
    }
  }
  if (quoted) throw new Error("Unclosed quoted CSV field.");
  if (cell || row.length) {
    row.push(cell);
    if (row.some((value) => value.trim())) rows.push(row);
  }
  return rows;
}

const cashFlowData = [
  { month: "Jan", income: 72, expenses: 45 },
  { month: "Feb", income: 74, expenses: 49 },
  { month: "Mar", income: 70, expenses: 46 },
  { month: "Apr", income: 82, expenses: 52 },
  { month: "May", income: 79, expenses: 57 },
  { month: "Jun", income: 85, expenses: 50 },
];

const categoryData = [
  { name: "Home & bills", amount: 23600, color: "#477c6b" },
  { name: "Food & drink", amount: 8420, color: "#d0a76e" },
  { name: "Transport", amount: 5180, color: "#7592b4" },
  { name: "Shopping", amount: 4200, color: "#b58e9b" },
  { name: "Other", amount: 3120, color: "#d7d4cb" },
];

function subscribeToTheme(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener("paisapilot-theme-change", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("paisapilot-theme-change", onChange);
  };
}

function getThemeSnapshot() {
  return window.localStorage.getItem("paisapilot-theme") === "dark";
}

function getServerThemeSnapshot() {
  return false;
}

function subscribeToToday(onStoreChange: () => void) {
  const intervalId = window.setInterval(onStoreChange, 60_000);
  return () => window.clearInterval(intervalId);
}

function getTodayLabel() {
  return new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).toUpperCase();
}

function getServerTodayLabel() {
  return "YOUR FINANCIAL OVERVIEW";
}

function getTodayDate() {
  return new Date().toISOString().slice(0, 10);
}

function getServerTodayDate() {
  return "2000-01-01";
}

function nextBillDate(dueDay: number, todayIso: string) {
  const [year, month, day] = todayIso.split("-").map(Number);
  let targetMonth = month;
  let targetYear = year;
  const monthEnd = (targetYearValue: number, monthValue: number) =>
    new Date(Date.UTC(targetYearValue, monthValue, 0)).getUTCDate();
  let targetDay = Math.min(dueDay, monthEnd(targetYear, targetMonth));
  if (targetDay < day) {
    targetMonth += 1;
    if (targetMonth > 12) {
      targetMonth = 1;
      targetYear += 1;
    }
    targetDay = Math.min(dueDay, monthEnd(targetYear, targetMonth));
  }
  return `${targetYear}-${String(targetMonth).padStart(2, "0")}-${String(targetDay).padStart(2, "0")}`;
}

const money = (amount: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);

function Logo() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  );
}

function TransactionRows({
  rows,
  onEdit,
  onDelete,
}: {
  rows: Transaction[];
  onEdit?: (transaction: Transaction) => void;
  onDelete?: (transaction: Transaction) => void;
}) {
  if (!rows.length) {
    return <p className="empty-note">No transactions match your search.</p>;
  }

  return (
    <div className="transaction-list">
      {rows.map((transaction, index) => {
        const Icon = transaction.icon;
        return (
          <div className="transaction-row" key={transaction.id ?? `${transaction.name}-${index}`}>
            <span className={`transaction-icon ${transaction.tone}`}><Icon size={17} strokeWidth={1.8} /></span>
            <span className="transaction-name">
              <strong>{transaction.name}</strong>
              <small>{transaction.category} <span>·</span> {transaction.date}</small>
            </span>
            <strong className={transaction.amount > 0 ? "amount positive" : "amount"}>
              {transaction.amount > 0 ? "+" : "−"}{money(Math.abs(transaction.amount))}
            </strong>
            {onEdit && onDelete ? <span className="transaction-actions">
              <button className="text-button" onClick={() => onEdit(transaction)}>Edit</button>
              <button className="text-button danger-action" onClick={() => onDelete(transaction)}>Delete</button>
            </span> : null}
          </div>
        );
      })}
    </div>
  );
}

function AccountAccessDialog({
  onClose,
  onAuthenticated,
}: {
  onClose: () => void;
  onAuthenticated: (user: SessionUser) => Promise<void>;
}) {
  const [registering, setRegistering] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    const formData = new FormData(event.currentTarget);
    try {
      const response = await fetch(`/api/auth/${registering ? "register" : "login"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: formData.get("email"),
          password: formData.get("password"),
          ...(registering ? { name: formData.get("name") } : {}),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to sign in.");
      await onAuthenticated(data.user);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to reach the finance service.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="dialog" role="dialog" aria-modal="true" aria-labelledby="account-dialog-title">
        <div className="dialog-heading">
          <div><p className="eyebrow">YOUR FINANCES, YOURS</p><h2 id="account-dialog-title">{registering ? "Create your account" : "Welcome back"}</h2></div>
          <button className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={18} /></button>
        </div>
        <p className="account-dialog-copy">Your transactions are private to your account. PaisaPilot will never ask for your banking password or UPI PIN.</p>
        <form className="transaction-form" onSubmit={submit}>
          {registering ? <label>Your name<input name="name" autoComplete="name" required maxLength={80} /></label> : null}
          <label>Email<input name="email" type="email" autoComplete="email" required maxLength={254} /></label>
          <label>Password<input name="password" type="password" autoComplete={registering ? "new-password" : "current-password"} required minLength={registering ? 12 : 1} maxLength={128} /></label>
          {error ? <p className="form-error" role="alert">{error}</p> : null}
          <button className="primary-button full-button" type="submit" disabled={pending}>{pending ? "Please wait…" : registering ? "Create account" : "Sign in"}</button>
        </form>
        <button className="account-mode-button" onClick={() => { setRegistering((value) => !value); setError(""); }}>
          {registering ? "Already have an account? Sign in" : "New to PaisaPilot? Create an account"}
        </button>
      </section>
    </div>
  );
}

function NewTransactionDialog({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (transaction: Transaction) => Promise<void>;
}) {
  const [error, setError] = useState("");

  function submitTransaction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const amount = Number(formData.get("amount"));
    const name = String(formData.get("name")).trim();
    if (!name || !Number.isFinite(amount) || amount <= 0) return;
    const type = String(formData.get("type"));
    const category = type === "Income" ? "Salary" : String(formData.get("category"));
    void onSave({
      name,
      category,
      date: "Just now",
      occurredAt: String(formData.get("occurredAt")),
      amount: type === "Income" ? amount : -amount,
      amountDecimal: String(formData.get("amount")),
      icon: category === "Housing" ? House : ReceiptText,
      tone: category === "Food & drink" ? "peach" : "green",
    }).catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Unable to save the transaction."));
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
        <div className="dialog-heading">
          <div><p className="eyebrow">KEEP YOUR MONEY IN SYNC</p><h2 id="dialog-title">Add a transaction</h2></div>
          <button className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={18} /></button>
        </div>
        <form className="transaction-form" onSubmit={submitTransaction}>
          <label>Description<input name="name" placeholder="e.g. Groceries" required /></label>
          <div className="form-grid">
            <label>Amount<input name="amount" type="number" min="0.01" max="999999999999.99" step="0.01" placeholder="0.00" required /></label>
            <label>Type<select name="type"><option>Expense</option><option>Income</option></select></label>
          </div>
          <label>Category<select name="category"><option>Food</option><option>Groceries</option><option>Housing</option><option>Transport</option><option>Utilities</option><option>Shopping</option><option>Healthcare</option><option>Entertainment</option><option>Education</option><option>EMI</option><option>Travel</option><option>Other</option></select></label>
          <label>Date<input name="occurredAt" type="date" defaultValue={new Date().toISOString().slice(0, 10)} required /></label>
          {error ? <p className="form-error" role="alert">{error}</p> : null}
          <button className="primary-button full-button" type="submit"><Plus size={16} /> Save transaction</button>
        </form>
      </section>
    </div>
  );
}

function EditTransactionDialog({
  transaction,
  onClose,
  onSave,
}: {
  transaction: Transaction;
  onClose: () => void;
  onSave: (transaction: Transaction, values: { name: string; category: string; type: "INCOME" | "EXPENSE"; amount: string; occurredAt: string }) => Promise<void>;
}) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setPending(true);
    setError("");
    try {
      await onSave(transaction, {
        name: String(data.get("name")),
        category: String(data.get("category")),
        type: String(data.get("type")) as "INCOME" | "EXPENSE",
        amount: String(data.get("amount")),
        occurredAt: String(data.get("occurredAt")),
      });
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to update transaction.");
    } finally {
      setPending(false);
    }
  }
  return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <section className="dialog" role="dialog" aria-modal="true" aria-labelledby="edit-transaction-title">
      <div className="dialog-heading"><div><p className="eyebrow">KEEP YOUR RECORDS ACCURATE</p><h2 id="edit-transaction-title">Edit transaction</h2></div><button className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={18} /></button></div>
      <form className="transaction-form" onSubmit={(event) => void submit(event)}>
        <label>Description<input name="name" defaultValue={transaction.name} maxLength={120} required /></label>
        <label>Category<select name="category" defaultValue={transaction.category}>{["Housing", "Groceries", "Food", "Transport", "Shopping", "Healthcare", "Entertainment", "Education", "EMI", "Utilities", "Travel", "Salary", "Other"].map((item) => <option key={item}>{item}</option>)}</select></label>
        <div className="form-grid"><label>Type<select name="type" defaultValue={transaction.amount >= 0 ? "INCOME" : "EXPENSE"}><option value="INCOME">Income</option><option value="EXPENSE">Expense</option></select></label><label>Amount (₹)<input name="amount" type="number" min="0.01" max="999999999999.99" step="0.01" defaultValue={transaction.amountDecimal ?? Math.abs(transaction.amount).toFixed(2)} required /></label></div>
        <label>Date<input name="occurredAt" type="date" defaultValue={transaction.occurredAt ?? new Date().toISOString().slice(0, 10)} required /></label>
        {error ? <p className="form-error" role="alert">{error}</p> : null}
        <button className="primary-button full-button" disabled={pending}>{pending ? "Saving…" : "Save changes"}</button>
      </form>
    </section>
  </div>;
}

function Overview({
  transactions,
  onNavigate,
  onAddTransaction,
  liveData,
  liveBills,
  liveGoals,
  safeToSpend,
  userName,
}: {
  transactions: Transaction[];
  onNavigate: (section: Section) => void;
  onAddTransaction: () => void;
  liveData: LiveOverview | null;
  liveBills: LiveBill[] | null;
  liveGoals: LiveGoal[] | null;
  safeToSpend?: number;
  userName?: string;
}) {
  const liveCategories = liveData?.categories.map((category, index) => ({
    name: category.category,
    amount: Number(category.amount),
    color: categoryColors[index % categoryColors.length],
  }));
  const displayedCashFlow = liveData
    ? liveData.cashFlow.map((month) => ({
        month: month.month,
        income: Number(month.income) / 1000,
        expenses: Number(month.expenses) / 1000,
      }))
    : cashFlowData;
  const monthlyIncome = liveData ? Number(liveData.income) : 85000;
  const monthlyExpenses = liveData ? Number(liveData.expenses) : 50320;
  const monthlySavings = liveData ? Number(liveData.savings) : 21400;
  const availableToSpend = safeToSpend ?? (liveData ? undefined : 14280);
  const displayedCategories = liveData ? liveCategories ?? [] : categoryData;
  const todayLabel = useSyncExternalStore(subscribeToToday, getTodayLabel, getServerTodayLabel);
  const todayDate = useSyncExternalStore(subscribeToToday, getTodayDate, getServerTodayDate);
  const upcomingBills = liveBills === null
    ? null
    : liveBills.filter((bill) => bill.active)
      .map((bill) => ({ ...bill, date: nextBillDate(bill.dueDay, todayDate) }))
      .sort((left, right) => left.date.localeCompare(right.date))
      .slice(0, 3);
  const primaryGoal = liveGoals?.[0] ?? null;
  const goalProgress = primaryGoal && Number(primaryGoal.targetAmount) > 0
    ? Math.min(100, (Number(primaryGoal.savedAmount) / Number(primaryGoal.targetAmount)) * 100)
    : 0;

  return (
    <>
      <div className="page-heading overview-heading">
        <div>
          <p className="eyebrow">{todayLabel || "YOUR FINANCIAL OVERVIEW"}</p>
          <h1>Good morning, {userName ?? "Aditi"} <span className="wave">✳</span></h1>
          <p className="page-subtitle">{liveData ? "Your account activity, updated from your saved transactions." : "Here's where your money stands today."}</p>
        </div>
        <button className="primary-button" onClick={onAddTransaction}><Plus size={16} /> Add transaction</button>
      </div>

      <section className="summary-grid" aria-label="Monthly financial summary">
        <article className="summary-card">
          <div className="summary-label">Monthly income <span className="summary-icon income"><ArrowDownRight size={16} /></span></div>
          <strong>{money(monthlyIncome)}</strong>
          <p><span className="trend-up"><ArrowUpRight size={13} /> {liveData ? "Recorded" : "8.2%"}</span> <span>{liveData ? "this month" : "vs. last month"}</span></p>
        </article>
        <article className="summary-card">
          <div className="summary-label">Total expenses <span className="summary-icon expenses"><ArrowUpRight size={16} /></span></div>
          <strong>{money(monthlyExpenses)}</strong>
          <p><span className="trend-down"><ArrowDownRight size={13} /> {liveData ? "Recorded" : "3.4%"}</span> <span>{liveData ? "this month" : "vs. last month"}</span></p>
        </article>
        <article className="summary-card">
          <div className="summary-label">Saved this month <span className="summary-icon saved"><Target size={15} /></span></div>
          <strong>{money(monthlySavings)}</strong>
          <p><span className="neutral-trend">{monthlyIncome > 0 ? `${((monthlySavings / monthlyIncome) * 100).toFixed(1)}%` : "0%"}</span> <span>of monthly income</span></p>
        </article>
        <article className="summary-card available-card">
          <div className="summary-label">Available to spend <span className="summary-icon available"><Wallet size={15} /></span></div>
          <strong>{availableToSpend === undefined ? "Set up plan" : money(availableToSpend)}</strong>
          <p><span>{availableToSpend === undefined ? "Add income in Settings" : liveData ? "Calculated from your plan" : "Safe for the rest of June"}</span></p>
        </article>
      </section>

      <div className="dashboard-grid">
        <section className="panel cashflow-panel">
          <div className="panel-heading">
            <div><h2>Cash flow</h2><p>Your income and spending over time</p></div>
            <span className="period-label">Last 6 months</span>
          </div>
          <div className="chart-legend"><span><i className="legend-income" /> Income</span><span><i className="legend-expenses" /> Expenses</span></div>
          <div className="cashflow-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={displayedCashFlow} margin={{ top: 10, right: 4, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="incomeFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#467b6a" stopOpacity={0.14} /><stop offset="95%" stopColor="#467b6a" stopOpacity={0} /></linearGradient>
                  <linearGradient id="expenseFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#d2a66c" stopOpacity={0.16} /><stop offset="95%" stopColor="#d2a66c" stopOpacity={0} /></linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="3 5" />
                <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fill: "var(--text-muted)", fontSize: 11 }} dy={10} />
                <YAxis tickLine={false} axisLine={false} tick={{ fill: "var(--text-muted)", fontSize: 11 }} tickFormatter={(value: number) => `₹${value}k`} />
                <Tooltip formatter={(value) => [`₹${value}k`, ""]} contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 10, color: "var(--text)" }} />
                <Area type="monotone" dataKey="income" stroke="#477c6b" strokeWidth={2.2} fill="url(#incomeFill)" />
                <Area type="monotone" dataKey="expenses" stroke="#d0a76e" strokeWidth={2.2} fill="url(#expenseFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="chart-footnote"><span><span className="small-dot" /> You saved <strong>{money(34700)}</strong> in June</span><button className="text-button" onClick={() => onNavigate("Reports")}>View report <ArrowRight size={14} /></button></div>
        </section>

        <section className="panel spending-panel">
          <div className="panel-heading">
            <div><h2>Where it goes</h2><p>Spending by category this month</p></div>
          </div>
          <div className="spending-content">
            <div className="donut-chart">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={displayedCategories} dataKey="amount" nameKey="name" innerRadius={56} outerRadius={76} paddingAngle={3} stroke="none" cornerRadius={4}>
                    {displayedCategories.map((category) => <Cell key={category.name} fill={category.color} />)}
                  </Pie>
                  <Tooltip formatter={(value) => money(Number(value))} contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 10, color: "var(--text)" }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="donut-total">              <strong>{money(displayedCategories.reduce((total, category) => total + category.amount, 0))}</strong><span>spent</span></div>
            </div>
            <div className="category-list">
              {displayedCategories.map((category) => <div className="category-row" key={category.name}><span><i style={{ backgroundColor: category.color }} />{category.name}</span><strong>{money(category.amount)}</strong></div>)}
            </div>
          </div>
          <button className="text-button category-link" onClick={() => onNavigate("Transactions")}>Explore spending <ArrowRight size={14} /></button>
        </section>

        <section className="panel insight-panel">
          <div className="insight-top"><span className="insight-spark"><Sparkles size={16} /></span><span className="eyebrow">A THOUGHT FOR YOU</span></div>
          <h2>{liveData ? "Your recorded spending, clearly." : "You're finding a good rhythm."}</h2>
          <p>{liveData
            ? <>Your saved transactions show <strong>{money(monthlyExpenses)}</strong> in expenses this month. Add earlier transactions to compare months.</>
            : <>You&apos;ve spent <strong>12% less on dining</strong> this month than last. That&apos;s an extra {money(2400)} staying in your pocket.</>}</p>
          <button className="text-button" onClick={() => onNavigate("Financial Insights")}>Explore your insights <ArrowRight size={14} /></button>
        </section>

        <section className="panel bills-panel">
          <div className="panel-heading">
            <div><h2>Coming up</h2><p>Your next few commitments</p></div>
            <button className="text-button" onClick={() => onNavigate("Bills & Subscriptions")}>See all <ArrowRight size={14} /></button>
          </div>
          {upcomingBills === null
            ? <>
                <div className="bill-row"><span className="bill-icon electricity"><span>ϟ</span></span><span className="bill-name"><strong>Electricity</strong><small>Due in 2 days · Jun 25</small></span><strong>{money(1850)}</strong></div>
                <div className="bill-row"><span className="bill-icon internet"><span>⌁</span></span><span className="bill-name"><strong>Home internet</strong><small>Due in 5 days · Jun 28</small></span><strong>{money(999)}</strong></div>
                <div className="bill-row"><span className="bill-icon card"><CreditCard size={16} /></span><span className="bill-name"><strong>Credit card</strong><small>Due in 8 days · Jul 1</small></span><strong>{money(6240)}</strong></div>
              </>
            : upcomingBills.length
              ? upcomingBills.map((bill) => <div className="bill-row" key={bill.id}><span className="bill-icon card"><CreditCard size={16} /></span><span className="bill-name"><strong>{bill.name}</strong><small>{bill.category} · Due {new Date(`${bill.date}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}</small></span><strong>{money(Number(bill.amount))}</strong></div>)
              : <p className="empty-note">No recurring payments saved yet.</p>}
        </section>

        <section className="panel transactions-panel">
          <div className="panel-heading">
            <div><h2>Recent activity</h2><p>Your latest money movements</p></div>
            <button className="text-button" onClick={() => onNavigate("Transactions")}>All activity <ArrowRight size={14} /></button>
          </div>
          <TransactionRows rows={transactions.slice(0, 4)} />
        </section>

        <section className="panel goal-panel">
          <div className="panel-heading"><div><h2>{primaryGoal?.name ?? (liveGoals === null ? "A little closer" : "Your goals")}</h2><p>{primaryGoal ? "Your savings goal" : liveGoals === null ? "Your emergency fund goal" : "Create a goal to start tracking progress"}</p></div></div>
          {primaryGoal
            ? <>
                <div className="goal-amounts"><strong>{money(Number(primaryGoal.savedAmount))}</strong><span>of {money(Number(primaryGoal.targetAmount))}</span></div>
                <div className="progress-track"><span style={{ width: `${goalProgress}%` }} /></div>
                <div className="goal-foot"><span>{goalProgress.toFixed(0)}% there</span><button className="text-button" onClick={() => onNavigate("Financial Goals")}>View goal <ArrowRight size={14} /></button></div>
                <p className="goal-tip">{primaryGoal.targetDate ? `Target date ${primaryGoal.targetDate}.` : "Add a target date to calculate a monthly plan."}</p>
              </>
            : liveGoals === null
              ? <>
                  <div className="goal-amounts"><strong>{money(64200)}</strong><span>of {money(100000)}</span></div>
                  <div className="progress-track"><span style={{ width: "64%" }} /></div>
                  <div className="goal-foot"><span>64% there</span><button className="text-button" onClick={() => onNavigate("Financial Goals")}>View goal <ArrowRight size={14} /></button></div>
                  <p className="goal-tip"><span>✳</span> At this pace, you&apos;ll reach your goal by October.</p>
                </>
              : <button className="text-button" onClick={() => onNavigate("Financial Goals")}>Create your first goal <ArrowRight size={14} /></button>}
        </section>
      </div>
    </>
  );
}

const sectionCopy: Record<Exclude<Section, "Overview" | "Transactions" | "AI Money Coach">, { intro: string; stats: { label: string; value: string; note: string }[]; items: string[] }> = {
  "My Money": { intro: "A clear picture of what you have, what you owe, and what’s coming in.", stats: [{ label: "Total balance", value: "₹1,24,680", note: "Across 2 accounts" }, { label: "Monthly income", value: "₹85,000", note: "Next payday in 7 days" }, { label: "Net cash flow", value: "+₹34,680", note: "So far this month" }], items: ["HDFC savings account", "Cash & other accounts"] },
  "Safe to Spend": { intro: "A thoughtful daily number, after the essentials and your goals are taken care of.", stats: [{ label: "Safe to spend", value: "₹14,280", note: "For the rest of June" }, { label: "Daily guide", value: "₹2,040", note: "7 days until payday" }, { label: "Set aside", value: "₹38,500", note: "Bills, essentials & savings" }], items: ["Upcoming bills · ₹9,089", "Savings commitment · ₹10,000", "Essentials & planned costs · ₹19,411"] },
  "Financial Forecast": { intro: "A helpful estimate of where your balance could be. Life can always change the numbers.", stats: [{ label: "In 7 days", value: "₹1,31,240", note: "Confidence: high" }, { label: "In 30 days", value: "₹1,62,500", note: "Confidence: moderate" }, { label: "Emergency cover", value: "2.4 months", note: "Based on recent essentials" }], items: ["25 Jun · Electricity bill · −₹1,850", "28 Jun · Home internet · −₹999", "01 Jul · Salary expected · +₹85,000"] },
  "Future Simulator": { intro: "Explore a big decision before it becomes a real one. Your current finances stay untouched.", stats: [{ label: "Monthly take-home", value: "₹85,000", note: "Based on the sample profile" }, { label: "Current savings", value: "₹64,200", note: "Emergency fund" }, { label: "Free cash flow", value: "₹34,680", note: "This month so far" }], items: ["Try a purchase or life change", "Compare monthly and upfront costs", "Save scenarios to revisit later"] },
  "Financial Goals": { intro: "Small, steady steps add up. Make room for the things that matter to you.", stats: [{ label: "Emergency fund", value: "₹64,200", note: "64% of ₹1,00,000" }, { label: "Monthly contribution", value: "₹10,000", note: "On track for October" }, { label: "Vacation fund", value: "₹18,500", note: "37% of ₹50,000" }], items: ["Emergency fund · target October 2025", "Goa getaway · target December 2025"] },
  "Debt Manager": { intro: "Understand your repayments and see how each payment moves you forward.", stats: [{ label: "Total outstanding", value: "₹1,82,400", note: "Across 2 accounts" }, { label: "Monthly repayments", value: "₹12,600", note: "Next due in 8 days" }, { label: "Debt-free estimate", value: "Aug 2027", note: "At your current pace" }], items: ["Personal loan · ₹1,24,000 remaining", "Credit card · ₹58,400 outstanding"] },
  "Bills & Subscriptions": { intro: "A little heads-up goes a long way. Know what’s due and when.", stats: [{ label: "Due this month", value: "₹12,848", note: "3 upcoming payments" }, { label: "Recurring monthly", value: "₹28,450", note: "Across 7 commitments" }, { label: "Next up", value: "2 days", note: "Electricity · ₹1,850" }], items: ["Electricity · Jun 25 · ₹1,850", "Home internet · Jun 28 · ₹999", "Credit card · Jul 1 · ₹6,240"] },
  "Financial Insights": { intro: "Patterns, not judgments. A few useful things your recent activity reveals.", stats: [{ label: "Dining out", value: "−12%", note: "Compared with May" }, { label: "Savings rate", value: "25.2%", note: "Up 3 points this month" }, { label: "Subscriptions", value: "₹2,148", note: "7 active payments" }], items: ["Your dining spend has eased for two months in a row.", "A small subscription review could free up ₹600 each month."] },
  Reports: { intro: "A calmer way to look back, learn, and plan what comes next.", stats: [{ label: "Income this month", value: "₹85,000", note: "June 2025" }, { label: "Spent this month", value: "₹50,320", note: "−3.4% from May" }, { label: "Saved this month", value: "₹21,400", note: "25.2% of income" }], items: ["June monthly summary", "Spending by category", "Income and savings trends"] },
  "Family Finance": { intro: "Plan together while keeping everyone’s financial details private and in their control.", stats: [{ label: "Shared plans", value: "Not set up", note: "Your finances remain private" }, { label: "Household goals", value: "—", note: "Create a shared goal" }, { label: "Invitations", value: "—", note: "Invite someone you trust" }], items: ["Shared budgets are not connected.", "Personal accounts are never shared automatically."] },
  Settings: { intro: "Make PaisaPilot feel like yours. Your data stays yours, too.", stats: [{ label: "Currency", value: "INR · ₹", note: "Indian Rupee" }, { label: "Payday", value: "1st of month", note: "Remind me 3 days before" }, { label: "Privacy", value: "Your control", note: "No bank data connected" }], items: ["Appearance · light or dark theme", "Notifications · upcoming bills", "Privacy · export or remove your data"] },
};

function FinancialProfileForm({
  onSave,
}: {
  onSave: (profile: FinancialProfile) => Promise<void>;
}) {
  const [profile, setProfile] = useState<FinancialProfile>({
    monthlyIncome: "0.00",
    currentBalance: "0.00",
    fixedObligations: "0.00",
    essentialExpenses: "0.00",
    savingsCommitment: "0.00",
    plannedExpenses: "0.00",
    paydayDay: 1,
  });
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/finance/profile", { cache: "no-store" })
      .then(async (response) => response.ok ? response.json() : null)
      .then((data) => {
        if (active && data?.profile) setProfile(data.profile as FinancialProfile);
      })
      .catch(() => {
        if (active) setError("Unable to load your financial plan.");
      });
    return () => { active = false; };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSaved(false);
    try {
      await onSave(profile);
      setSaved(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to update your financial plan.");
    }
  }

  function update(field: keyof FinancialProfile, value: string) {
    setProfile((current) => ({ ...current, [field]: field === "paydayDay" ? Number(value) : value }));
  }

  return (
    <form className="financial-profile-form" onSubmit={submit}>
      <div className="profile-form-heading"><strong>Your monthly plan</strong><small>These amounts power your Safe to Spend estimate.</small></div>
      <div className="profile-form-grid">
        <label>Monthly income<input aria-label="Monthly income" type="number" min="0" max="999999999999.99" step="0.01" value={profile.monthlyIncome} onChange={(event) => update("monthlyIncome", event.target.value)} required /></label>
        <label>Fixed obligations<input aria-label="Fixed obligations" type="number" min="0" step="0.01" value={profile.fixedObligations} onChange={(event) => update("fixedObligations", event.target.value)} required /></label>
        <label>Essentials<input aria-label="Essential expenses" type="number" min="0" step="0.01" value={profile.essentialExpenses} onChange={(event) => update("essentialExpenses", event.target.value)} required /></label>
        <label>Savings commitment<input aria-label="Savings commitment" type="number" min="0" step="0.01" value={profile.savingsCommitment} onChange={(event) => update("savingsCommitment", event.target.value)} required /></label>
        <label>Other planned expenses<input aria-label="Other planned expenses" type="number" min="0" step="0.01" value={profile.plannedExpenses} onChange={(event) => update("plannedExpenses", event.target.value)} required /></label>
        <label>Payday (day of month)<input aria-label="Payday day of month" type="number" min="1" max="28" step="1" value={profile.paydayDay} onChange={(event) => update("paydayDay", event.target.value)} required /></label>
      </div>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
      {saved ? <p className="profile-saved" role="status">Your monthly plan is saved.</p> : null}
      <button className="primary-button" type="submit">Save financial plan</button>
    </form>
  );
}

function Workspace({
  section,
  onToggleTheme,
  isSignedIn,
  safeToSpend,
  onSaveProfile,
}: {
  section: Exclude<Section, "Overview" | "Transactions" | "AI Money Coach">;
  onToggleTheme: () => void;
  isSignedIn: boolean;
  safeToSpend: LiveSafeToSpend | null;
  onSaveProfile: (profile: FinancialProfile) => Promise<void>;
}) {
  const [scenarioAmount, setScenarioAmount] = useState(80000);
  const [scenarioType, setScenarioType] = useState("Buy a phone");
  const details = sectionCopy[section];
  const costPerMonth = Math.ceil(scenarioAmount / 12);
  const workspaceStats = section === "Safe to Spend" && isSignedIn
    ? safeToSpend
      ? [
          { label: "Safe to spend", value: money(Number(safeToSpend.safeToSpend)), note: `For the next ${safeToSpend.daysUntilPayday} days` },
          { label: "Daily guide", value: money(Number(safeToSpend.dailyAllowance)), note: "Until your next payday" },
          { label: "Monthly discretionary", value: money(Number(safeToSpend.monthlyBudget)), note: "After your commitments" },
        ]
      : [
          { label: "Safe to spend", value: "Set up plan", note: "Add your income and commitments in Settings" },
          { label: "Daily guide", value: "—", note: "Available after setup" },
          { label: "Monthly discretionary", value: "—", note: "Available after setup" },
        ]
    : section === "Settings"
      ? [
          { label: "Currency", value: "INR · ₹", note: "Indian number grouping" },
          { label: "Security", value: "Private", note: "Account-scoped access" },
          { label: "Data", value: isSignedIn ? "Exportable" : "No account data", note: "You control your records" },
        ]
      : details.stats;

  return (
    <>
      <div className="page-heading">
        <div><p className="eyebrow">YOUR FINANCIAL WORKSPACE</p><h1>{section}</h1><p className="page-subtitle">{details.intro}</p></div>
        {section === "Future Simulator" ? <span className="local-only-badge"><ShieldCheck size={14} /> Private simulation</span> : null}
      </div>
      <div className="workspace-stats">
        {workspaceStats.map((stat) => <article className="summary-card" key={stat.label}><span className="summary-label">{stat.label}</span><strong>{stat.value}</strong><p>{stat.note}</p></article>)}
      </div>
      <div className="workspace-grid">
        <section className="panel workspace-main">
          <div className="panel-heading"><div><h2>{section === "Future Simulator" ? "Try a what-if" : section === "Settings" ? "Your preferences" : "A closer look"}</h2><p>{section === "Future Simulator" ? "An estimate, not financial advice." : "A little more detail for your next decision."}</p></div></div>
          {section === "Future Simulator" ? (
            <div className="simulator">
              <label>What are you thinking about?<select value={scenarioType} onChange={(event) => setScenarioType(event.target.value)}><option>Buy a phone</option><option>Plan a vacation</option><option>Move to a new apartment</option><option>Start a new EMI</option></select></label>
              <label>One-time cost<input type="number" min="0" step="1000" value={scenarioAmount} onChange={(event) => setScenarioAmount(Number(event.target.value))} /></label>
              <div className="scenario-result"><span className="insight-spark"><Sparkles size={16} /></span><div><strong>{scenarioType} could mean about {money(costPerMonth)} a month</strong><p>Spread across 12 months, before interest or fees. This is a simple estimate based on the amount you entered.</p></div></div>
              <div className="scenario-bars"><span>Monthly income <b>₹85,000</b><i><em style={{ width: "85%" }} /></i></span><span>Scenario cost per month <b>{money(costPerMonth)}</b><i><em className="scenario-bar-alt" style={{ width: `${Math.min(100, (costPerMonth / 85000) * 100)}%` }} /></i></span></div>
            </div>
          ) : section === "Settings" ? (
            <>
            <div className="settings-options">
              <div><span><strong>Appearance</strong><small>Choose a comfortable theme</small></span><button className="select-button" onClick={onToggleTheme}><Moon size={14} /> Toggle theme</button></div>
              <div><span><strong>Currency</strong><small>Indian Rupee · ₹</small></span><span className="setting-status"><Check size={14} /> Active</span></div>
              <div><span><strong>Connected accounts</strong><small>No bank data connected</small></span><span className="setting-status">Private</span></div>
            </div>
            {isSignedIn
              ? <FinancialProfileForm onSave={onSaveProfile} />
              : <p className="data-note">Sign in to save a financial plan and use personalized calculations.</p>}
            {isSignedIn ? <div className="settings-account-actions">
              <a className="secondary-button" href="/api/account"><Download size={15} /> Export account data</a>
              <button className="secondary-button danger-action" onClick={async () => {
                if (!window.confirm("Permanently delete your account and all its financial records? This cannot be undone.")) return;
                const response = await fetch("/api/account", { method: "DELETE" });
                if (response.ok) window.location.reload();
                else window.alert("Unable to delete your account. Please try again.");
              }}>Delete account</button>
            </div> : null}
            </>
          ) : (
            <div className="detail-list">{details.items.map((item, index) => <div key={item}><span className={`detail-icon detail-${index}`}><Check size={15} /></span><span>{item}</span><ChevronRight size={16} /></div>)}</div>
          )}
        </section>
        <aside className="panel assumptions-panel">
          <span className="eyebrow">A NOTE ON YOUR NUMBERS</span>
          <h2>Helpful, not certain.</h2>
          <p>Personal settings apply only to your account. No bank connection is configured; you control which financial details you enter.</p>
          <div className="assumptions-line"><ShieldCheck size={16} /><span>No bank account connected</span></div>
          <div className="assumptions-line"><CalendarDays size={16} /><span>All monetary values are in Indian rupees</span></div>
          <p className="data-note">Your monthly plan is saved to your private account and can be exported or deleted in Settings.</p>
        </aside>
      </div>
    </>
  );
}

function Coach({ signedIn }: { signedIn: boolean }) {
  const prompts = ["Can I afford a new car?", "Where did my money go this month?", "How much should I save?", "Help me become debt-free."];
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [chatText, setChatText] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [history, setHistory] = useState<{ id: string; title: string; lastMessage: string | null }[]>([]);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!signedIn) return;
    fetch("/api/coach", { cache: "no-store" })
      .then(async (response) => response.ok ? response.json() : null)
      .then((data) => { if (data) setHistory(data.conversations); })
      .catch(() => setError("Unable to load previous conversations."));
  }, [signedIn]);

  async function askCoach(text: string) {
    if (!text.trim()) return;
    if (!signedIn) {
      setError("Sign in to ask questions using your private financial data.");
      return;
    }
    setQuestion(text);
    setAnswer("");
    setChatText("");
    setError("");
    setLoading(true);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const response = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, ...(conversationId ? { conversationId } : {}) }),
        signal: controller.signal,
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error ?? "Unable to contact the money coach.");
      }
      if (!response.body) throw new Error("The AI provider returned an empty response.");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        let eventType = "message";
        for (const line of lines) {
          if (line.startsWith("event: ")) eventType = line.slice(7);
          if (!line.startsWith("data: ")) continue;
          const payload = JSON.parse(line.slice(6));
          if (eventType === "done") {
            setConversationId(payload.conversationId);
            setHistory((current) => [{ id: payload.conversationId, title: text.slice(0, 120), lastMessage: answer }, ...current.filter((item) => item.id !== payload.conversationId)]);
          } else if (eventType === "error") setError(payload.error);
          else if (typeof payload.text === "string") setAnswer((current) => current + payload.text);
          eventType = "message";
        }
      }
    } catch (reason) {
      if (!(reason instanceof DOMException && reason.name === "AbortError")) {
        setError(reason instanceof Error ? reason.message : "The money coach is unavailable.");
      }
    } finally {
      setLoading(false);
      abortRef.current = null;
    }
  }

  async function openConversation(id: string) {
    setError("");
    try {
      const response = await fetch(`/api/coach/${id}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to open the conversation.");
      const messages = data.messages as { role: string; content: string }[];
      setConversationId(id);
      setQuestion([...messages].reverse().find((message) => message.role === "USER")?.content ?? data.conversation.title);
      setAnswer([...messages].reverse().find((message) => message.role === "ASSISTANT")?.content ?? "");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to open the conversation.");
    }
  }

  return (
    <>
      <div className="coach-topline"><span className="coach-status"><span /> YOUR PRIVATE MONEY SPACE</span>{conversationId ? <button className="text-button" onClick={() => { setConversationId(null); setQuestion(""); setAnswer(""); setError(""); }}>New conversation <Plus size={14} /></button> : null}</div>
      {!signedIn ? <section className="panel data-gate"><ShieldCheck size={22} /><h2>Your real financial context is private.</h2><p>Sign in to use the money coach. It will only receive financial details saved in your account.</p></section> : history.length ? <nav className="conversation-history" aria-label="Recent coach conversations">{history.slice(0, 5).map((item) => <button key={item.id} className={conversationId === item.id ? "selected" : ""} onClick={() => void openConversation(item.id)}>{item.title}</button>)}</nav> : null}
      <div className={`coach-content ${question ? "has-conversation" : ""}`}>
        {!question ? <div className="coach-empty">
          <span className="coach-symbol"><Sparkles size={23} strokeWidth={1.5} /></span>
          <p className="eyebrow">A LITTLE CLARITY GOES A LONG WAY</p>
          <h1>Let&apos;s make your money<br />work smarter.</h1>
          <p className="coach-description">Ask anything about your finances. Understand your spending, explore decisions, and plan your future.</p>
          <div className="prompt-grid">{prompts.map((prompt) => <button key={prompt} onClick={() => void askCoach(prompt)}>{prompt}<ArrowUpRight size={14} /></button>)}</div>
        </div> : <div className="conversation">
          <p className="eyebrow">YOUR CONVERSATION</p><div className="user-question">{question}</div>
          <div className="coach-answer"><span className="coach-symbol small"><Sparkles size={16} /></span><div><p>{answer || (loading ? "Thinking…" : "")}</p><small>Grounded in saved details where available · Verify assumptions before making a decision</small></div></div>
          {answer ? <button className="text-button" onClick={() => void navigator.clipboard.writeText(answer)}>Copy response <ArrowRight size={14} /></button> : null}
        </div>}
        <form className="composer" onSubmit={(event) => { event.preventDefault(); void askCoach(chatText); }}>
          <textarea aria-label="Ask PaisaPilot a question" placeholder={signedIn ? "Ask anything about your money..." : "Sign in to ask about your finances"} value={chatText} disabled={!signedIn || loading} onChange={(event) => setChatText(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); void askCoach(chatText); } }} rows={2} />
          <div className="composer-bottom"><span>Thoughtful guidance, grounded in your numbers.</span>{loading ? <button className="secondary-button" type="button" onClick={() => abortRef.current?.abort()}>Stop</button> : <button className="send-button" type="submit" aria-label="Send message" disabled={!chatText.trim() || !signedIn}><Send size={16} /></button>}</div>
        </form>
        {error ? <p className="form-error" role="alert">{error}</p> : null}
        <p className="coach-disclaimer"><CircleHelp size={13} /> AI can make mistakes. It does not execute payments or replace qualified financial advice.</p>
      </div>
    </>
  );
}

export default function Home() {
  const [activeSection, setActiveSection] = useState<Section>("Overview");
  const darkMode = useSyncExternalStore(subscribeToTheme, getThemeSnapshot, getServerThemeSnapshot);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [accountDialogOpen, setAccountDialogOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [transactions, setTransactions] = useState(transactionsSeed);
  const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [csvNotice, setCsvNotice] = useState("");
  const [user, setUser] = useState<SessionUser | null>(null);
  const [liveOverview, setLiveOverview] = useState<LiveOverview | null>(null);
  const [liveSafeToSpend, setLiveSafeToSpend] = useState<LiveSafeToSpend | null>(null);
  const [liveBills, setLiveBills] = useState<LiveBill[] | null>(null);
  const [liveGoals, setLiveGoals] = useState<LiveGoal[] | null>(null);
  const [apiNotice, setApiNotice] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.documentElement.dataset.theme = darkMode ? "dark" : "light";
  }, [darkMode]);

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        searchInputRef.current?.focus();
      }
    }
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  useEffect(() => {
    function handleWorkspaceNavigation(event: Event) {
      const section = (event as CustomEvent<Section>).detail;
      if (navigation.some((group) => group.some((item) => item.label === section))) navigate(section);
    }
    window.addEventListener("paisapilot:navigate", handleWorkspaceNavigation);
    return () => window.removeEventListener("paisapilot:navigate", handleWorkspaceNavigation);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session", { cache: "no-store" })
      .then(async (response) => response.ok ? response.json() : null)
      .then(async (data) => {
        if (!active || !data?.user) return;
        const accountData = await fetchAccountData();
        if (!active) return;
        setUser(data.user as SessionUser);
        setTransactions(accountData.transactions);
        setLiveOverview(accountData.overview);
        setLiveSafeToSpend(accountData.safeToSpend);
        setLiveBills(accountData.bills);
        setLiveGoals(accountData.goals);
      })
      .catch(() => {
        if (active) setApiNotice("Unable to load your account data. Check your connection and try again.");
      });
    return () => { active = false; };
  }, []);

  const filteredTransactions = useMemo(
    () => transactions.filter((transaction) =>
      `${transaction.name} ${transaction.category}`.toLowerCase().includes(search.toLowerCase()) &&
      (!categoryFilter || transaction.category === categoryFilter) &&
      (!typeFilter || (typeFilter === "INCOME" ? transaction.amount > 0 : transaction.amount < 0)) &&
      (!dateFrom || !transaction.occurredAt || transaction.occurredAt >= dateFrom) &&
      (!dateTo || !transaction.occurredAt || transaction.occurredAt <= dateTo),
    ),
    [transactions, search, categoryFilter, typeFilter, dateFrom, dateTo],
  );

  function navigate(section: Section, preserveSearch = false) {
    setActiveSection(section);
    setSidebarOpen(false);
    if (!preserveSearch) setSearch("");
  }

  function toggleTheme() {
    window.localStorage.setItem("paisapilot-theme", darkMode ? "light" : "dark");
    window.dispatchEvent(new Event("paisapilot-theme-change"));
  }

  function applyAccountData(accountData: Awaited<ReturnType<typeof fetchAccountData>>) {
    setTransactions(accountData.transactions);
    setLiveOverview(accountData.overview);
    setLiveSafeToSpend(accountData.safeToSpend);
    setLiveBills(accountData.bills);
    setLiveGoals(accountData.goals);
  }

  async function saveTransaction(transaction: Transaction) {
    if (user) {
      const response = await fetch("/api/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: transaction.name,
          category: transaction.category,
          type: transaction.amount > 0 ? "INCOME" : "EXPENSE",
          amount: transaction.amountDecimal ?? Math.abs(transaction.amount).toFixed(2),
          ...(transaction.occurredAt ? { occurredAt: transaction.occurredAt } : {}),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to save the transaction.");
      const created = mapApiTransaction(data.transaction);
      setTransactions((current) => [created, ...current]);
      const refreshed = await fetchAccountData();
      applyAccountData(refreshed);
      setApiNotice("");
    } else {
      setTransactions((current) => [transaction, ...current]);
    }
    setDialogOpen(false);
  }

  async function updateTransaction(transaction: Transaction, values: { name: string; category: string; type: "INCOME" | "EXPENSE"; amount: string; occurredAt: string }) {
    const updated = {
      ...transaction,
      ...mapApiTransaction({
        id: transaction.id ?? "",
        ...values,
        amount: values.amount,
        occurredAt: values.occurredAt,
      }),
      amountDecimal: values.amount,
    };
    if (user && transaction.id) {
      const response = await fetch(`/api/transactions/${transaction.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Unable to update transaction.");
      setTransactions((current) => current.map((item) => item.id === transaction.id ? mapApiTransaction(data.transaction) : item));
    } else {
      setTransactions((current) => current.map((item) => item === transaction ? updated : item));
    }
    if (user) applyAccountData(await fetchAccountData());
    setSelectedTransaction(null);
  }

  async function deleteTransaction(transaction: Transaction) {
    if (!window.confirm(`Delete “${transaction.name}”? This cannot be undone.`)) return;
    if (user && transaction.id) {
      const response = await fetch(`/api/transactions/${transaction.id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) {
        setApiNotice(data.error ?? "Unable to delete transaction.");
        return;
      }
    }
    setTransactions((current) => current.filter((item) => item !== transaction));
    if (user) applyAccountData(await fetchAccountData());
  }

  function exportTransactions() {
    const fields = ["name", "category", "type", "amount", "occurredAt"];
    const quote = (value: string) => {
      const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
      return `"${safe.replaceAll('"', '""')}"`;
    };
    const rows = [
      fields.join(","),
      ...transactions.map((item) => [
        item.name,
        item.category,
        item.amount > 0 ? "INCOME" : "EXPENSE",
        item.amountDecimal ?? Math.abs(item.amount).toFixed(2),
        item.occurredAt ?? "",
      ].map(quote).join(",")),
    ];
    const url = URL.createObjectURL(new Blob([rows.join("\r\n")], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "paisapilot-transactions.csv";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function importTransactions(file?: File) {
    if (!file) return;
    if (file.size > 1_000_000) {
      setCsvNotice("CSV import is limited to 1 MB per file.");
      return;
    }
    if (!user) {
      setCsvNotice("Sign in before importing financial records.");
      return;
    }
    setCsvNotice("");
    try {
      const rows = parseCsv(await file.text());
      if (rows.length > 1001) {
        setCsvNotice("CSV import is limited to 1,000 transactions per file.");
        return;
      }
      const header = (rows.shift() ?? []).map((value) => value.trim().toLowerCase());
      const index = (key: string) => header.indexOf(key);
      const imported: Transaction[] = [];
      let failed = 0;
      for (const row of rows) {
        const name = row[index("name")]?.trim();
        const category = row[index("category")]?.trim();
        const type = row[index("type")]?.trim().toUpperCase();
        const amount = row[index("amount")]?.trim();
        const occurredAt = row[index("occurredat")]?.trim() || row[index("date")]?.trim();
        if (!name || !category || !amount || (type !== "INCOME" && type !== "EXPENSE")) { failed += 1; continue; }
        try {
          const response = await fetch("/api/transactions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, category, type, amount, ...(occurredAt ? { occurredAt } : {}) }),
          });
          const data = await response.json();
          if (!response.ok) throw new Error();
          imported.push(mapApiTransaction(data.transaction));
        } catch {
          failed += 1;
        }
      }
      setTransactions((current) => [...imported, ...current]);
      if (imported.length) applyAccountData(await fetchAccountData());
      setCsvNotice(`${imported.length} imported${failed ? ` · ${failed} row${failed === 1 ? "" : "s"} skipped` : ""}.`);
    } catch {
      setCsvNotice("Unable to read this CSV. Use the template columns: name, category, type, amount, occurredAt.");
    }
  }

  async function signIn(userData: SessionUser) {
    const accountData = await fetchAccountData();
    setUser(userData);
    setTransactions(accountData.transactions);
    setLiveOverview(accountData.overview);
    setLiveSafeToSpend(accountData.safeToSpend);
    setLiveBills(accountData.bills);
    setLiveGoals(accountData.goals);
    setApiNotice("");
    setAccountDialogOpen(false);
  }

  async function saveFinancialProfile(profile: FinancialProfile) {
    const response = await fetch("/api/finance/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(profile),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error ?? "Unable to update your financial plan.");

    const safeResponse = await fetch("/api/finance/safe-to-spend", { cache: "no-store" });
    if (!safeResponse.ok) throw new Error("Your plan was saved, but the Safe to Spend estimate could not be calculated.");
    const safeData = await safeResponse.json();
    setLiveSafeToSpend(safeData as LiveSafeToSpend);
    const refreshed = await fetchAccountData();
    applyAccountData(refreshed);
    setApiNotice("");
  }

  async function signOut() {
    const response = await fetch("/api/auth/logout", { method: "POST" });
    if (!response.ok) {
      setApiNotice("Unable to sign out. Please try again.");
      return;
    }
    setUser(null);
    setLiveOverview(null);
    setLiveSafeToSpend(null);
    setLiveBills(null);
    setLiveGoals(null);
    setTransactions(transactionsSeed);
    setApiNotice("");
  }

  const pageTitle = activeSection === "Overview" ? "Overview" : activeSection;

  return (
    <main className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""} ${sidebarCollapsed ? "sidebar-collapsed" : ""}`}>
        <div className="brand">
          <Logo />
          <span className="brand-name">paisa<span>pilot</span></span>
          <button className="collapse-button" aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={() => setSidebarCollapsed((value) => !value)}><ChevronLeft size={16} /></button>
          <button className="mobile-close icon-button" aria-label="Close menu" onClick={() => setSidebarOpen(false)}><X size={18} /></button>
        </div>
        <div className="workspace-switcher"><span className="avatar">A</span><span className="workspace-label"><strong>Aditi&apos;s space</strong><small>Personal workspace</small></span></div>
        <nav className="side-nav" aria-label="Main navigation">
          {navigation.map((group, groupIndex) => <div className="nav-group" key={group[0].label}>
            <p className="nav-group-title">{["YOUR MONEY", "PLAN AHEAD", "MAKE SENSE OF IT", "YOUR SPACE"][groupIndex]}</p>
            {group.map(({ label, icon: Icon }) => <button key={label} title={sidebarCollapsed ? label : undefined} className={`nav-item ${activeSection === label ? "active" : ""}`} onClick={() => navigate(label as Section)} aria-current={activeSection === label ? "page" : undefined}><Icon size={17} strokeWidth={1.8} /><span>{label}</span>{label === "Bills & Subscriptions" ? <span className="nav-count">3</span> : null}</button>)}
          </div>)}
        </nav>
        <div className="sidebar-bottom">
          <button className="sidebar-help" onClick={() => navigate("AI Money Coach")}><span className="help-mark"><Sparkles size={15} /></span><span><strong>A little help?</strong><small>Meet your money coach</small></span><ChevronRight size={15} /></button>
          <div className="profile-button"><span className="avatar profile-avatar">{(user?.name ?? "AS").split(" ").map((part) => part[0]).slice(0, 2).join("")}</span><span className="workspace-label"><strong>{user?.name ?? "Aditi Sharma"}</strong><small>{user ? "Personal account" : "Demo account"}</small></span></div>
          <button className="theme-toggle" onClick={toggleTheme} aria-label={darkMode ? "Switch to light appearance" : "Switch to dark appearance"} aria-pressed={darkMode}>{darkMode ? <Sun size={15} /> : <Moon size={15} />}<span>{darkMode ? "Light appearance" : "Dark appearance"}</span><span className="toggle-track"><i /></span></button>
        </div>
      </aside>
      {sidebarOpen ? <button aria-label="Close navigation" className="mobile-scrim" onClick={() => setSidebarOpen(false)} /> : null}

      <section className="main-column">
        <header className="topbar">
          <div className="breadcrumb"><button className="menu-button icon-button" aria-label="Open navigation" onClick={() => setSidebarOpen(true)}><Menu size={19} /></button><span>My workspace</span><ChevronRight size={14} /><strong>{pageTitle}</strong></div>
          <div className="top-actions">
            <label className="search-field"><Search size={16} /><input ref={searchInputRef} value={search} onChange={(event) => setSearch(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && search.trim()) navigate("Transactions", true); }} placeholder="Search anything" aria-label="Search transactions" /><kbd>⌘ K</kbd></label>
            <button className="icon-button notification-button" aria-label="View upcoming bills" onClick={() => navigate("Bills & Subscriptions")}><Bell size={18} /><i /></button>
            {user
              ? <button className="account-action" onClick={signOut}>Sign out</button>
              : <button className="account-action" onClick={() => setAccountDialogOpen(true)}>Sign in</button>}
            <span className="top-avatar" title={user?.name ?? "Demo account"}>{(user?.name ?? "AS").split(" ").map((part) => part[0]).slice(0, 2).join("")}</span>
          </div>
        </header>

        <div className="workspace-content">
          {apiNotice ? <p className="api-notice" role="status">{apiNotice}</p> : null}
          {activeSection === "Overview" ? <Overview transactions={transactions} onNavigate={navigate} onAddTransaction={() => setDialogOpen(true)} liveData={liveOverview} liveBills={liveBills} liveGoals={liveGoals} safeToSpend={liveSafeToSpend ? Number(liveSafeToSpend.safeToSpend) : undefined} userName={user?.name.split(" ")[0]} /> : null}
          {activeSection === "Transactions" ? <>
            <div className="page-heading"><div><p className="eyebrow">EVERY LITTLE THING, IN ONE PLACE</p><h1>Transactions</h1><p className="page-subtitle">Record, filter, edit, and export your money movements.</p></div><div className="transaction-toolbar">
              <button className="secondary-button" onClick={exportTransactions}><Download size={15} /> Export CSV</button>
              <label className="secondary-button csv-import"><Upload size={15} /> Import CSV<input type="file" accept=".csv,text/csv" onChange={(event) => { void importTransactions(event.target.files?.[0]); event.currentTarget.value = ""; }} /></label>
              <button className="primary-button" onClick={() => setDialogOpen(true)}><Plus size={16} /> Add transaction</button>
            </div></div>
            {csvNotice ? <p className="api-notice" role="status">{csvNotice}</p> : null}
            <section className="panel full-transactions">
              <div className="panel-heading"><div><h2>All activity</h2><p>{filteredTransactions.length} matching transactions</p></div><span className="period-label"><CalendarDays size={14} /> Saved records</span></div>
              <div className="transaction-filters">
                <select aria-label="Filter by category" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}><option value="">All categories</option>{["Housing", "Groceries", "Food", "Transport", "Shopping", "Healthcare", "Entertainment", "Education", "EMI", "Utilities", "Travel", "Salary", "Other"].map((item) => <option key={item}>{item}</option>)}</select>
                <select aria-label="Filter by type" value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}><option value="">Income and expenses</option><option value="INCOME">Income</option><option value="EXPENSE">Expenses</option></select>
                <label>From<input aria-label="Filter date from" type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} /></label>
                <label>To<input aria-label="Filter date to" type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} /></label>
              </div>
              <TransactionRows rows={filteredTransactions} onEdit={setSelectedTransaction} onDelete={(transaction) => void deleteTransaction(transaction)} />
            </section>
          </> : null}
          {activeSection === "AI Money Coach" ? <Coach signedIn={Boolean(user)} /> : null}
          {activeSection !== "Overview" && activeSection !== "Transactions" && activeSection !== "AI Money Coach" ? (
            activeSection === "Settings"
              ? <Workspace section={activeSection} onToggleTheme={toggleTheme} isSignedIn={Boolean(user)} safeToSpend={liveSafeToSpend} onSaveProfile={saveFinancialProfile} />
              : <ProductWorkspace section={activeSection} signedIn={Boolean(user)} safeToSpend={liveSafeToSpend} onSaveProfile={saveFinancialProfile} onToggleTheme={toggleTheme} onSignIn={() => setAccountDialogOpen(true)} />
          ) : null}
          <footer className="workspace-footer"><span>Made for your money, not the other way around.</span><span><ShieldCheck size={13} /> Your finances stay private</span></footer>
        </div>
      </section>
      {dialogOpen ? <NewTransactionDialog onClose={() => setDialogOpen(false)} onSave={saveTransaction} /> : null}
      {selectedTransaction ? <EditTransactionDialog transaction={selectedTransaction} onClose={() => setSelectedTransaction(null)} onSave={updateTransaction} /> : null}
      {accountDialogOpen ? <AccountAccessDialog onClose={() => setAccountDialogOpen(false)} onAuthenticated={signIn} /> : null}
      <button className="mobile-theme-button icon-button" aria-label="Toggle theme" onClick={toggleTheme}>{darkMode ? <Sun size={17} /> : <Moon size={17} />}</button>
    </main>
  );
}
