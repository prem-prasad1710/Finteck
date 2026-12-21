import { z } from "zod";
import { currentUser } from "@/lib/server/auth";
import { getDatabase } from "@/lib/server/db";
import { errorResponse, readJson, serverError } from "@/lib/server/http";

export const runtime = "nodejs";

const categories = [
  "Housing", "Groceries", "Food", "Transport", "Shopping", "Healthcare",
  "Entertainment", "Education", "EMI", "Utilities", "Travel", "Salary", "Other",
] as const;

const transactionSchema = z.object({
  name: z.string().trim().min(1).max(120),
  category: z.enum(categories),
  type: z.enum(["INCOME", "EXPENSE"]),
  amount: z.string().regex(/^(?:0|[1-9]\d{0,11})(?:\.\d{1,2})?$/),
  occurredAt: z.iso.date().optional(),
}).refine((value) => Number(value.amount) > 0, {
  message: "Transaction amount must be greater than zero.",
  path: ["amount"],
});

export async function GET() {
  const user = await currentUser();
  if (!user) return errorResponse("Sign in to access your transactions.", 401);

  try {
    const sql = getDatabase();
    const transactions = await sql`
      SELECT id, name, category, type, amount::text AS amount, occurred_at::text AS "occurredAt"
      FROM transactions
      WHERE user_id = ${user.id}
      ORDER BY occurred_at DESC, created_at DESC
      LIMIT 500
    `;
    return Response.json({ transactions });
  } catch (error) {
    return serverError(error);
  }
}

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return errorResponse("Sign in to add a transaction.", 401);
  const parsed = transactionSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return errorResponse("Check the transaction description, category, type, amount, and date.", 400);
  }

  try {
    const sql = getDatabase();
    const transaction = await sql.begin(async (tx) => {
      const [created] = await tx`
        INSERT INTO transactions (user_id, name, category, type, amount, occurred_at)
        VALUES (
          ${user.id},
          ${parsed.data.name},
          ${parsed.data.category},
          ${parsed.data.type},
          ${parsed.data.amount},
          ${parsed.data.occurredAt ?? new Date().toISOString().slice(0, 10)}
        )
        RETURNING id, name, category, type, amount::text AS amount, occurred_at::text AS "occurredAt"
      `;
      await tx`
        INSERT INTO audit_logs (user_id, action, record_type, record_id)
        VALUES (${user.id}, 'transaction.created', 'transaction', ${created.id})
      `;
      return created;
    });
    return Response.json({ transaction }, { status: 201 });
  } catch (error) {
    return serverError(error);
  }
}
