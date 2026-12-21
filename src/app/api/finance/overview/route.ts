import { currentUser } from "@/lib/server/auth";
import { formatMinorUnits, parseMoneyToMinorUnits } from "@/lib/finance/money";
import { getDatabase } from "@/lib/server/db";
import { errorResponse, serverError } from "@/lib/server/http";

export const runtime = "nodejs";

export async function GET() {
  const user = await currentUser();
  if (!user) return errorResponse("Sign in to access your financial overview.", 401);

  try {
    const sql = getDatabase();
    const [totals] = await sql`
      SELECT
        COALESCE(SUM(amount) FILTER (WHERE type = 'INCOME'), 0)::text AS income,
        COALESCE(SUM(amount) FILTER (WHERE type = 'EXPENSE'), 0)::text AS expenses
      FROM transactions
      WHERE user_id = ${user.id}
        AND occurred_at >= date_trunc('month', CURRENT_DATE)::date
        AND occurred_at < (date_trunc('month', CURRENT_DATE) + interval '1 month')::date
    `;
    const categories = await sql`
      SELECT category, COALESCE(SUM(amount), 0)::text AS amount
      FROM transactions
      WHERE user_id = ${user.id}
        AND type = 'EXPENSE'
        AND occurred_at >= date_trunc('month', CURRENT_DATE)::date
        AND occurred_at < (date_trunc('month', CURRENT_DATE) + interval '1 month')::date
      GROUP BY category
      ORDER BY SUM(amount) DESC
    `;
    const cashFlow = await sql`
      SELECT to_char(month_start, 'Mon') AS month,
             COALESCE(SUM(t.amount) FILTER (WHERE t.type = 'INCOME'), 0)::text AS income,
             COALESCE(SUM(t.amount) FILTER (WHERE t.type = 'EXPENSE'), 0)::text AS expenses
      FROM generate_series(
        date_trunc('month', CURRENT_DATE) - interval '5 months',
        date_trunc('month', CURRENT_DATE),
        interval '1 month'
      ) AS month_start
      LEFT JOIN transactions t
        ON t.user_id = ${user.id}
        AND t.occurred_at >= month_start::date
        AND t.occurred_at < (month_start + interval '1 month')::date
      GROUP BY month_start
      ORDER BY month_start
    `;

    return Response.json({
      income: totals.income,
      expenses: totals.expenses,
      savings: formatMinorUnits(
        parseMoneyToMinorUnits(totals.income) - parseMoneyToMinorUnits(totals.expenses),
      ),
      categories,
      cashFlow,
    });
  } catch (error) {
    return serverError(error);
  }
}
