import { z } from "zod";
import { currentUser } from "@/lib/server/auth";
import { getDatabase } from "@/lib/server/db";
import { errorResponse, readJson, serverError } from "@/lib/server/http";

export const runtime = "nodejs";

const categories = [
  "Housing", "Groceries", "Food", "Transport", "Shopping", "Healthcare",
  "Entertainment", "Education", "EMI", "Utilities", "Travel", "Salary", "Other",
] as const;

const updateSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  category: z.enum(categories).optional(),
  type: z.enum(["INCOME", "EXPENSE"]).optional(),
  amount: z.string().regex(/^(?:0|[1-9]\d{0,11})(?:\.\d{1,2})?$/).optional(),
  occurredAt: z.iso.date().optional(),
}).refine((value) => Object.keys(value).length > 0, {
  message: "Provide at least one field to update.",
});

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  const user = await currentUser();
  if (!user) return errorResponse("Sign in to update a transaction.", 401);
  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success) return errorResponse("Transaction not found.", 404);
  const parsed = updateSchema.safeParse(await readJson(request));
  if (!parsed.success) return errorResponse("Check the transaction fields and try again.", 400);
  if (parsed.data.amount !== undefined && Number(parsed.data.amount) <= 0) {
    return errorResponse("Transaction amount must be greater than zero.", 400);
  }

  try {
    const sql = getDatabase();
    const { name, category, type, amount, occurredAt } = parsed.data;
    const updated = await sql.begin(async (tx) => {
      const [record] = await tx`
        UPDATE transactions
        SET name = COALESCE(${name ?? null}, name),
            category = COALESCE(${category ?? null}, category),
            type = COALESCE(${type ?? null}, type),
            amount = COALESCE(${amount ?? null}, amount),
            occurred_at = COALESCE(${occurredAt ?? null}, occurred_at),
            updated_at = now()
        WHERE id = ${id} AND user_id = ${user.id}
        RETURNING id, name, category, type, amount::text AS amount, occurred_at::text AS "occurredAt"
      `;
      if (record) {
        await tx`
          INSERT INTO audit_logs (user_id, action, record_type, record_id)
          VALUES (${user.id}, 'transaction.updated', 'transaction', ${id})
        `;
      }
      return record;
    });
    if (!updated) return errorResponse("Transaction not found.", 404);
    return Response.json({ transaction: updated });
  } catch (error) {
    return serverError(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const user = await currentUser();
  if (!user) return errorResponse("Sign in to delete a transaction.", 401);
  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success) return errorResponse("Transaction not found.", 404);

  try {
    const sql = getDatabase();
    const deleted = await sql.begin(async (tx) => {
      const [record] = await tx`
        DELETE FROM transactions
        WHERE id = ${id} AND user_id = ${user.id}
        RETURNING id
      `;
      if (record) {
        await tx`
          INSERT INTO audit_logs (user_id, action, record_type, record_id)
          VALUES (${user.id}, 'transaction.deleted', 'transaction', ${id})
        `;
      }
      return record;
    });
    if (!deleted) return errorResponse("Transaction not found.", 404);
    return Response.json({ success: true });
  } catch (error) {
    return serverError(error);
  }
}
