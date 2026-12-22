import { z } from "zod";
import { parseMoneyToMinorUnits, parsePercentageToTenThousandths } from "@/lib/finance/money";
import { currentUser } from "@/lib/server/auth";
import { getDatabase } from "@/lib/server/db";
import { errorResponse, readJson, serverError } from "@/lib/server/http";

const money = z.string().regex(/^(?:0|[1-9]\d{0,11})(?:\.\d{1,2})?$/);
const positiveMoney = money.refine((value) => {
  try {
    return parseMoneyToMinorUnits(value) > 0n;
  } catch {
    return false;
  }
});
const categories = [
  "Housing", "Groceries", "Food", "Transport", "Shopping", "Healthcare",
  "Entertainment", "Education", "EMI", "Utilities", "Travel", "Other",
] as const;
const rate = z.string()
  .regex(/^(?:0|[1-9]\d{0,2})(?:\.\d{1,4})?$/)
  .refine((value) => {
    try {
      return parsePercentageToTenThousandths(value) <= 1_000_000n;
    } catch {
      return false;
    }
  });
const schemas = {
  goals: z.object({
    name: z.string().trim().min(1).max(120),
    targetAmount: positiveMoney,
    savedAmount: money.default("0"),
    targetDate: z.iso.date().nullable().optional(),
    monthlyContribution: money.default("0"),
  }).strict(),
  bills: z.object({
    name: z.string().trim().min(1).max(120),
    category: z.enum(categories),
    amount: positiveMoney,
    dueDay: z.number().int().min(1).max(31),
    active: z.boolean().default(true),
  }).strict(),
  loans: z.object({
    name: z.string().trim().min(1).max(120),
    outstandingPrincipal: money,
    annualInterestRate: rate,
    monthlyPayment: money,
    nextDueDate: z.iso.date().nullable().optional(),
  }).strict(),
  scenarios: z.object({
    name: z.string().trim().min(1).max(120),
    inputs: z.object({
      purchaseAmount: positiveMoney,
      upfrontPayment: money,
      annualInterestRate: rate,
      termMonths: z.number().int().min(1).max(600),
    }).strict().refine((value) => {
      try {
        return parseMoneyToMinorUnits(value.upfrontPayment) <= parseMoneyToMinorUnits(value.purchaseAmount);
      } catch {
        return false;
      }
    }),
  }).strict(),
};

type Resource = keyof typeof schemas;
type Context = { params: Promise<{ resource: string }> };

function isResource(value: string): value is Resource {
  return Object.hasOwn(schemas, value);
}

export async function GET(_request: Request, context: Context) {
  const user = await currentUser();
  if (!user) return errorResponse("Sign in to access your financial records.", 401);
  const { resource } = await context.params;
  if (!isResource(resource)) return errorResponse("Financial resource not found.", 404);

  try {
    const sql = getDatabase();
    if (resource === "goals") {
      const records = await sql`
        SELECT id, name, target_amount::text AS "targetAmount",
               saved_amount::text AS "savedAmount", target_date::text AS "targetDate",
               monthly_contribution::text AS "monthlyContribution"
        FROM financial_goals WHERE user_id = ${user.id} ORDER BY created_at DESC
      `;
      return Response.json({ records });
    }
    if (resource === "bills") {
      const records = await sql`
        SELECT id, name, category, amount::text AS amount, due_day AS "dueDay", active
        FROM recurring_payments WHERE user_id = ${user.id} ORDER BY due_day, name
      `;
      return Response.json({ records });
    }
    if (resource === "loans") {
      const records = await sql`
        SELECT id, name, outstanding_principal::text AS "outstandingPrincipal",
               annual_interest_rate::text AS "annualInterestRate",
               monthly_payment::text AS "monthlyPayment", next_due_date::text AS "nextDueDate"
        FROM loans WHERE user_id = ${user.id} ORDER BY created_at DESC
      `;
      return Response.json({ records });
    }
    const records = await sql`
      SELECT id, name, inputs, created_at AS "createdAt"
      FROM financial_scenarios WHERE user_id = ${user.id} ORDER BY updated_at DESC
    `;
    return Response.json({ records });
  } catch (error) {
    return serverError(error);
  }
}

export async function POST(request: Request, context: Context) {
  const user = await currentUser();
  if (!user) return errorResponse("Sign in to save financial records.", 401);
  const { resource } = await context.params;
  if (!isResource(resource)) return errorResponse("Financial resource not found.", 404);
  const parsed = schemas[resource].safeParse(await readJson(request));
  if (!parsed.success) return errorResponse("Check the record details and try again.", 400);

  try {
    const sql = getDatabase();
    const record = await sql.begin(async (tx) => {
      let created;
      if (resource === "goals") {
        const value = parsed.data as z.infer<typeof schemas.goals>;
        [created] = await tx`
          INSERT INTO financial_goals (user_id, name, target_amount, saved_amount, target_date, monthly_contribution)
          VALUES (${user.id}, ${value.name}, ${value.targetAmount}, ${value.savedAmount},
                  ${value.targetDate ?? null}, ${value.monthlyContribution})
          RETURNING id, name, target_amount::text AS "targetAmount",
                    saved_amount::text AS "savedAmount", target_date::text AS "targetDate",
                    monthly_contribution::text AS "monthlyContribution"
        `;
      } else if (resource === "bills") {
        const value = parsed.data as z.infer<typeof schemas.bills>;
        [created] = await tx`
          INSERT INTO recurring_payments (user_id, name, category, amount, due_day, active)
          VALUES (${user.id}, ${value.name}, ${value.category}, ${value.amount}, ${value.dueDay}, ${value.active})
          RETURNING id, name, category, amount::text AS amount, due_day AS "dueDay", active
        `;
      } else if (resource === "loans") {
        const value = parsed.data as z.infer<typeof schemas.loans>;
        [created] = await tx`
          INSERT INTO loans (user_id, name, outstanding_principal, annual_interest_rate, monthly_payment, next_due_date)
          VALUES (${user.id}, ${value.name}, ${value.outstandingPrincipal}, ${value.annualInterestRate},
                  ${value.monthlyPayment}, ${value.nextDueDate ?? null})
          RETURNING id, name, outstanding_principal::text AS "outstandingPrincipal",
                    annual_interest_rate::text AS "annualInterestRate",
                    monthly_payment::text AS "monthlyPayment", next_due_date::text AS "nextDueDate"
        `;
      } else {
        const value = parsed.data as z.infer<typeof schemas.scenarios>;
        [created] = await tx`
          INSERT INTO financial_scenarios (user_id, name, inputs)
          VALUES (${user.id}, ${value.name}, ${sql.json(value.inputs)})
          RETURNING id, name, inputs, created_at AS "createdAt"
        `;
      }
      await tx`
        INSERT INTO audit_logs (user_id, action, record_type, record_id)
        VALUES (${user.id}, ${`finance.${resource}.created`}, ${resource}, ${created.id})
      `;
      return created;
    });
    return Response.json({ record }, { status: 201 });
  } catch (error) {
    return serverError(error);
  }
}
