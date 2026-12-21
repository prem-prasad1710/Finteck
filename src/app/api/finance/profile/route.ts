import { z } from "zod";
import { currentUser } from "@/lib/server/auth";
import { getDatabase } from "@/lib/server/db";
import { errorResponse, readJson, serverError } from "@/lib/server/http";

export const runtime = "nodejs";

const money = z.string().regex(/^(?:0|[1-9]\d{0,11})(?:\.\d{1,2})?$/);
const profileSchema = z.object({
  monthlyIncome: money.optional(),
  currentBalance: money.optional(),
  fixedObligations: money.optional(),
  essentialExpenses: money.optional(),
  savingsCommitment: money.optional(),
  plannedExpenses: money.optional(),
  paydayDay: z.number().int().min(1).max(28).optional(),
}).refine((value) => Object.keys(value).length > 0, {
  message: "Provide at least one profile field to update.",
});

export async function GET() {
  const user = await currentUser();
  if (!user) return errorResponse("Sign in to access your financial profile.", 401);

  try {
    const sql = getDatabase();
    const [profile] = await sql`
      SELECT monthly_income::text AS "monthlyIncome",
             current_balance::text AS "currentBalance",
             fixed_obligations::text AS "fixedObligations",
             essential_expenses::text AS "essentialExpenses",
             savings_commitment::text AS "savingsCommitment",
             planned_expenses::text AS "plannedExpenses",
             payday_day AS "paydayDay"
      FROM finance_profiles
      WHERE user_id = ${user.id}
    `;
    return Response.json({ profile: profile ?? null });
  } catch (error) {
    return serverError(error);
  }
}

export async function PATCH(request: Request) {
  const user = await currentUser();
  if (!user) return errorResponse("Sign in to update your financial profile.", 401);
  const parsed = profileSchema.safeParse(await readJson(request));
  if (!parsed.success) return errorResponse("Check the financial profile values and try again.", 400);

  try {
    const sql = getDatabase();
    const value = parsed.data;
    const [profile] = await sql`
      INSERT INTO finance_profiles (
        user_id, monthly_income, current_balance, fixed_obligations,
        essential_expenses, savings_commitment, planned_expenses, payday_day
      )
      VALUES (
        ${user.id},
        ${value.monthlyIncome ?? "0"},
        ${value.currentBalance ?? "0"},
        ${value.fixedObligations ?? "0"},
        ${value.essentialExpenses ?? "0"},
        ${value.savingsCommitment ?? "0"},
        ${value.plannedExpenses ?? "0"},
        ${value.paydayDay ?? 1}
      )
      ON CONFLICT (user_id) DO UPDATE SET
        monthly_income = COALESCE(${value.monthlyIncome ?? null}, finance_profiles.monthly_income),
        current_balance = COALESCE(${value.currentBalance ?? null}, finance_profiles.current_balance),
        fixed_obligations = COALESCE(${value.fixedObligations ?? null}, finance_profiles.fixed_obligations),
        essential_expenses = COALESCE(${value.essentialExpenses ?? null}, finance_profiles.essential_expenses),
        savings_commitment = COALESCE(${value.savingsCommitment ?? null}, finance_profiles.savings_commitment),
        planned_expenses = COALESCE(${value.plannedExpenses ?? null}, finance_profiles.planned_expenses),
        payday_day = COALESCE(${value.paydayDay ?? null}, finance_profiles.payday_day),
        updated_at = now()
      RETURNING monthly_income::text AS "monthlyIncome",
                current_balance::text AS "currentBalance",
                fixed_obligations::text AS "fixedObligations",
                essential_expenses::text AS "essentialExpenses",
                savings_commitment::text AS "savingsCommitment",
                planned_expenses::text AS "plannedExpenses",
                payday_day AS "paydayDay"
    `;
    await sql`
      INSERT INTO audit_logs (user_id, action, record_type)
      VALUES (${user.id}, 'finance_profile.updated', 'finance_profile')
    `;
    return Response.json({ profile });
  } catch (error) {
    return serverError(error);
  }
}
