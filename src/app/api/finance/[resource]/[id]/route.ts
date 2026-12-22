import { z } from "zod";
import { parseMoneyToMinorUnits, parsePercentageToTenThousandths } from "@/lib/finance/money";
import { currentUser } from "@/lib/server/auth";
import { getDatabase } from "@/lib/server/db";
import { errorResponse, readJson, serverError } from "@/lib/server/http";

type Context = { params: Promise<{ resource: string; id: string }> };
const idSchema = z.uuid();
const money = z.string().regex(/^(?:0|[1-9]\d{0,11})(?:\.\d{1,2})?$/);
const positiveMoney = money.refine((amount) => {
  try {
    return parseMoneyToMinorUnits(amount) > 0n;
  } catch {
    return false;
  }
});
const annualRate = z.string().regex(/^(?:0|[1-9]\d{0,2})(?:\.\d{1,4})?$/)
  .refine((rate) => {
    try {
      return parsePercentageToTenThousandths(rate) <= 1_000_000n;
    } catch {
      return false;
    }
  });

export async function DELETE(_request: Request, context: Context) {
  const user = await currentUser();
  if (!user) return errorResponse("Sign in to delete financial records.", 401);
  const { resource, id } = await context.params;
  if (!["goals", "bills", "loans", "scenarios"].includes(resource) || !idSchema.safeParse(id).success) {
    return errorResponse("Financial record not found.", 404);
  }

  try {
    const sql = getDatabase();
    const table = {
      goals: "financial_goals",
      bills: "recurring_payments",
      loans: "loans",
      scenarios: "financial_scenarios",
    }[resource]!;
    const deleted = await sql.begin(async (tx) => {
      const [record] = await tx`
        DELETE FROM ${tx(table)}
        WHERE id = ${id} AND user_id = ${user.id}
        RETURNING id
      `;
      if (record) {
        await tx`
          INSERT INTO audit_logs (user_id, action, record_type, record_id)
          VALUES (${user.id}, ${`finance.${resource}.deleted`}, ${resource}, ${id})
        `;
      }
      return record;
    });
    if (!deleted) return errorResponse("Financial record not found.", 404);
    return Response.json({ success: true });
  } catch (error) {
    return serverError(error);
  }
}

export async function PATCH(request: Request, context: Context) {
  const user = await currentUser();
  if (!user) return errorResponse("Sign in to update financial records.", 401);
  const { resource, id } = await context.params;
  if (!["goals", "bills", "loans", "scenarios"].includes(resource) || !idSchema.safeParse(id).success) {
    return errorResponse("Financial record not found.", 404);
  }
  const input = await readJson(request);
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return errorResponse("Provide valid record fields.", 400);
  }
  const sql = getDatabase();
  const table = {
    goals: "financial_goals",
    bills: "recurring_payments",
    loans: "loans",
    scenarios: "financial_scenarios",
  }[resource]!;

  try {
    const [existing] = await sql`
      SELECT id FROM ${sql(table)} WHERE id = ${id} AND user_id = ${user.id}
    `;
    if (!existing) return errorResponse("Financial record not found.", 404);

    let updated;
    if (resource === "goals") {
      const value = z.object({
        name: z.string().trim().min(1).max(120).optional(),
        targetAmount: positiveMoney.optional(),
        savedAmount: money.optional(),
        targetDate: z.iso.date().nullable().optional(),
        monthlyContribution: money.optional(),
      }).strict().safeParse(input);
      if (!value.success || !Object.keys(value.data).length) return errorResponse("Check the goal values.", 400);
      [updated] = await sql`
        UPDATE financial_goals SET
          name = COALESCE(${value.data.name ?? null}, name),
          target_amount = COALESCE(${value.data.targetAmount ?? null}, target_amount),
          saved_amount = COALESCE(${value.data.savedAmount ?? null}, saved_amount),
          target_date = CASE WHEN ${Object.hasOwn(value.data, "targetDate")} THEN ${value.data.targetDate ?? null} ELSE target_date END,
          monthly_contribution = COALESCE(${value.data.monthlyContribution ?? null}, monthly_contribution),
          updated_at = now()
        WHERE id = ${id} AND user_id = ${user.id}
        RETURNING id, name, target_amount::text AS "targetAmount", saved_amount::text AS "savedAmount",
                  target_date::text AS "targetDate", monthly_contribution::text AS "monthlyContribution"
      `;
    } else if (resource === "bills") {
      const value = z.object({
        name: z.string().trim().min(1).max(120).optional(),
        category: z.enum(["Housing", "Groceries", "Food", "Transport", "Shopping", "Healthcare", "Entertainment", "Education", "EMI", "Utilities", "Travel", "Other"]).optional(),
        amount: positiveMoney.optional(),
        dueDay: z.number().int().min(1).max(31).optional(),
        active: z.boolean().optional(),
      }).strict().safeParse(input);
      if (!value.success || !Object.keys(value.data).length) return errorResponse("Check the bill values.", 400);
      [updated] = await sql`
        UPDATE recurring_payments SET
          name = COALESCE(${value.data.name ?? null}, name),
          category = COALESCE(${value.data.category ?? null}, category),
          amount = COALESCE(${value.data.amount ?? null}, amount),
          due_day = COALESCE(${value.data.dueDay ?? null}, due_day),
          active = COALESCE(${value.data.active ?? null}, active)
        WHERE id = ${id} AND user_id = ${user.id}
        RETURNING id, name, category, amount::text AS amount, due_day AS "dueDay", active
      `;
    } else if (resource === "loans") {
      const value = z.object({
        name: z.string().trim().min(1).max(120).optional(),
        outstandingPrincipal: money.optional(),
        annualInterestRate: annualRate.optional(),
        monthlyPayment: money.optional(),
        nextDueDate: z.iso.date().nullable().optional(),
      }).strict().safeParse(input);
      if (!value.success || !Object.keys(value.data).length) return errorResponse("Check the loan values.", 400);
      [updated] = await sql`
        UPDATE loans SET
          name = COALESCE(${value.data.name ?? null}, name),
          outstanding_principal = COALESCE(${value.data.outstandingPrincipal ?? null}, outstanding_principal),
          annual_interest_rate = COALESCE(${value.data.annualInterestRate ?? null}, annual_interest_rate),
          monthly_payment = COALESCE(${value.data.monthlyPayment ?? null}, monthly_payment),
          next_due_date = CASE WHEN ${Object.hasOwn(value.data, "nextDueDate")} THEN ${value.data.nextDueDate ?? null} ELSE next_due_date END,
          updated_at = now()
        WHERE id = ${id} AND user_id = ${user.id}
        RETURNING id, name, outstanding_principal::text AS "outstandingPrincipal",
                  annual_interest_rate::text AS "annualInterestRate",
                  monthly_payment::text AS "monthlyPayment", next_due_date::text AS "nextDueDate"
      `;
    } else {
      const value = z.object({
        name: z.string().trim().min(1).max(120).optional(),
        inputs: z.object({
          purchaseAmount: positiveMoney,
          upfrontPayment: money,
          annualInterestRate: annualRate,
          termMonths: z.number().int().min(1).max(600),
        }).strict().refine((value) => {
          try {
            return parseMoneyToMinorUnits(value.upfrontPayment) <= parseMoneyToMinorUnits(value.purchaseAmount);
          } catch {
            return false;
          }
        }).optional(),
      }).strict().safeParse(input);
      if (!value.success || !Object.keys(value.data).length) return errorResponse("Check the scenario values.", 400);
      [updated] = await sql`
        UPDATE financial_scenarios SET
          name = COALESCE(${value.data.name ?? null}, name),
          inputs = COALESCE(${value.data.inputs ? sql.json(value.data.inputs) : null}, inputs),
          updated_at = now()
        WHERE id = ${id} AND user_id = ${user.id}
        RETURNING id, name, inputs, created_at AS "createdAt"
      `;
    }
    await sql`
      INSERT INTO audit_logs (user_id, action, record_type, record_id)
      VALUES (${user.id}, ${`finance.${resource}.updated`}, ${resource}, ${id})
    `;
    return Response.json({ record: updated });
  } catch (error) {
    return serverError(error);
  }
}
