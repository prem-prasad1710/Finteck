import { calculateForecast } from "@/lib/finance/projections";
import { formatMinorUnits, parseMoneyToMinorUnits } from "@/lib/finance/money";
import { currentUser } from "@/lib/server/auth";
import { getDatabase } from "@/lib/server/db";
import { errorResponse, serverError } from "@/lib/server/http";

export async function GET() {
  const user = await currentUser();
  if (!user) return errorResponse("Sign in to access your financial forecast.", 401);

  try {
    const sql = getDatabase();
    const [profile] = await sql`
      SELECT monthly_income::text AS "monthlyIncome",
             current_balance::text AS "currentBalance",
             fixed_obligations::text AS "fixedObligations",
             essential_expenses::text AS "essentialExpenses",
             savings_commitment::text AS "savingsCommitment",
             planned_expenses::text AS "plannedExpenses"
      FROM finance_profiles WHERE user_id = ${user.id}
    `;
    if (!profile || parseMoneyToMinorUnits(profile.monthlyIncome) <= 0n) {
      return errorResponse("Add your income and current balance in Settings to create a forecast.", 409);
    }

    const [spending] = await sql`
      SELECT COALESCE(SUM(amount), 0)::text AS amount
      FROM transactions
      WHERE user_id = ${user.id}
        AND type = 'EXPENSE'
        AND category IN ('Food', 'Transport', 'Shopping', 'Entertainment', 'Travel', 'Other')
        AND occurred_at >= date_trunc('month', CURRENT_DATE) - interval '2 months'
        AND occurred_at < date_trunc('month', CURRENT_DATE) + interval '1 month'
    `;
    const averageVariableExpenses = parseMoneyToMinorUnits(spending.amount) / 3n;
    const forecast = calculateForecast({
      currentBalancePaise: parseMoneyToMinorUnits(profile.currentBalance),
      monthlyIncomePaise: parseMoneyToMinorUnits(profile.monthlyIncome),
      monthlyObligationsPaise:
        parseMoneyToMinorUnits(profile.fixedObligations) +
        parseMoneyToMinorUnits(profile.essentialExpenses) +
        parseMoneyToMinorUnits(profile.savingsCommitment) +
        parseMoneyToMinorUnits(profile.plannedExpenses),
      monthlyVariableExpensesPaise: averageVariableExpenses,
    });

    return Response.json({
      ...forecast,
      observedVariableExpenses: formatMinorUnits(averageVariableExpenses),
      currency: "INR",
    });
  } catch (error) {
    return serverError(error);
  }
}
