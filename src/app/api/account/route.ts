import { cookies } from "next/headers";
import { currentUser, sessionCookieName, sessionCookieOptions } from "@/lib/server/auth";
import { getDatabase } from "@/lib/server/db";
import { errorResponse, serverError } from "@/lib/server/http";

export async function GET() {
  const user = await currentUser();
  if (!user) return errorResponse("Sign in to export your data.", 401);

  try {
    const sql = getDatabase();
    const [profile] = await sql`
      SELECT monthly_income::text AS "monthlyIncome", current_balance::text AS "currentBalance",
             fixed_obligations::text AS "fixedObligations", essential_expenses::text AS "essentialExpenses",
             savings_commitment::text AS "savingsCommitment", planned_expenses::text AS "plannedExpenses",
             payday_day AS "paydayDay"
      FROM finance_profiles WHERE user_id = ${user.id}
    `;
    const [transactions, goals, bills, loans, scenarios] = await Promise.all([
      sql`SELECT name, category, type, amount::text AS amount, occurred_at::text AS "occurredAt" FROM transactions WHERE user_id = ${user.id} ORDER BY occurred_at`,
      sql`SELECT name, target_amount::text AS "targetAmount", saved_amount::text AS "savedAmount", target_date::text AS "targetDate", monthly_contribution::text AS "monthlyContribution" FROM financial_goals WHERE user_id = ${user.id}`,
      sql`SELECT name, category, amount::text AS amount, due_day AS "dueDay", active FROM recurring_payments WHERE user_id = ${user.id}`,
      sql`SELECT name, outstanding_principal::text AS "outstandingPrincipal", annual_interest_rate::text AS "annualInterestRate", monthly_payment::text AS "monthlyPayment", next_due_date::text AS "nextDueDate" FROM loans WHERE user_id = ${user.id}`,
      sql`SELECT name, inputs, created_at AS "createdAt" FROM financial_scenarios WHERE user_id = ${user.id}`,
    ]);
    return Response.json({
      exportedAt: new Date().toISOString(),
      user: { email: user.email, name: user.name },
      profile: profile ?? null,
      transactions,
      goals,
      recurringPayments: bills,
      loans,
      scenarios,
    }, {
      headers: { "Content-Disposition": 'attachment; filename="paisapilot-data.json"' },
    });
  } catch (error) {
    return serverError(error);
  }
}

export async function DELETE() {
  const user = await currentUser();
  if (!user) return errorResponse("Sign in to delete your account.", 401);

  try {
    const sql = getDatabase();
    await sql`DELETE FROM users WHERE id = ${user.id}`;
    (await cookies()).set(sessionCookieName, "", { ...sessionCookieOptions(), maxAge: 0 });
    return new Response(null, { status: 204 });
  } catch (error) {
    return serverError(error);
  }
}
