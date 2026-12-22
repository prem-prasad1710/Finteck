import { currentUser } from "@/lib/server/auth";
import { formatMinorUnits, parseMoneyToMinorUnits } from "@/lib/finance/money";
import { calculateSafeToSpend } from "@/lib/finance/safe-to-spend";
import { getDatabase } from "@/lib/server/db";
import { errorResponse, serverError } from "@/lib/server/http";

function daysUntilPayday(paydayDay: number) {
  const today = new Date();
  const year = today.getUTCFullYear();
  const month = today.getUTCMonth();
  const currentDay = today.getUTCDate();
  const nextPayday = currentDay < paydayDay
    ? new Date(Date.UTC(year, month, paydayDay))
    : new Date(Date.UTC(year, month + 1, paydayDay));
  return Math.ceil((nextPayday.getTime() - Date.UTC(year, month, currentDay)) / 86_400_000);
}

export async function GET() {
  const user = await currentUser();
  if (!user) return errorResponse("Sign in to calculate your safe-to-spend amount.", 401);

  try {
    const sql = getDatabase();
    const [profile] = await sql`
      SELECT monthly_income::text AS "monthlyIncome",
             fixed_obligations::text AS "fixedObligations",
             essential_expenses::text AS "essentialExpenses",
             savings_commitment::text AS "savingsCommitment",
             planned_expenses::text AS "plannedExpenses",
             payday_day AS "paydayDay"
      FROM finance_profiles
      WHERE user_id = ${user.id}
    `;
    if (!profile) return errorResponse("Set up your financial profile before using this calculation.", 409);
    if (parseMoneyToMinorUnits(profile.monthlyIncome) <= 0n) {
      return errorResponse("Add your monthly income in Settings before calculating this amount.", 409);
    }

    const [spent] = await sql`
      SELECT COALESCE(SUM(amount), 0)::text AS amount
      FROM transactions
      WHERE user_id = ${user.id}
        AND type = 'EXPENSE'
        AND category IN ('Food', 'Transport', 'Shopping', 'Entertainment', 'Travel', 'Other')
        AND occurred_at >= date_trunc('month', CURRENT_DATE)::date
        AND occurred_at < (date_trunc('month', CURRENT_DATE) + interval '1 month')::date
    `;
    const result = calculateSafeToSpend({
      monthlyIncomePaise: parseMoneyToMinorUnits(profile.monthlyIncome),
      fixedObligationsPaise: parseMoneyToMinorUnits(profile.fixedObligations),
      essentialExpensesPaise: parseMoneyToMinorUnits(profile.essentialExpenses),
      savingsCommitmentPaise: parseMoneyToMinorUnits(profile.savingsCommitment),
      plannedExpensesPaise: parseMoneyToMinorUnits(profile.plannedExpenses),
      discretionarySpentPaise: parseMoneyToMinorUnits(spent.amount),
      daysUntilPayday: daysUntilPayday(profile.paydayDay),
    });

    return Response.json({
      monthlyBudget: formatMinorUnits(result.monthlyBudgetPaise),
      safeToSpend: formatMinorUnits(result.safeToSpendPaise),
      dailyAllowance: formatMinorUnits(result.dailyAllowancePaise),
      weeklyAllowance: formatMinorUnits(result.weeklyAllowancePaise),
      daysUntilPayday: result.daysUntilPayday,
      calculation: "Income minus fixed obligations, essentials, savings, planned expenses, and recorded discretionary spending.",
      assumptions: [
        "Only Food, Transport, Shopping, Entertainment, Travel, and Other transaction categories count as discretionary spending.",
        "Unrecorded expenses are not included.",
      ],
    });
  } catch (error) {
    return serverError(error);
  }
}
