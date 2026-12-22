import { z } from "zod";
import { parseMoneyToMinorUnits } from "@/lib/finance/money";
import { calculateSafeToSpend } from "@/lib/finance/safe-to-spend";
import { currentUser } from "@/lib/server/auth";
import { getDatabase } from "@/lib/server/db";
import { errorResponse, readJson, serverError } from "@/lib/server/http";

const requestSchema = z.object({
  message: z.string().trim().min(1).max(2000),
  conversationId: z.uuid().optional(),
});

export async function GET() {
  const user = await currentUser();
  if (!user) return errorResponse("Sign in to view your money coach conversations.", 401);
  try {
    const sql = getDatabase();
    const conversations = await sql`
      SELECT c.id, c.title, c.created_at AS "createdAt",
             (SELECT m.content FROM ai_messages m WHERE m.conversation_id = c.id ORDER BY m.created_at DESC LIMIT 1) AS "lastMessage"
      FROM ai_conversations c WHERE c.user_id = ${user.id}
      ORDER BY c.updated_at DESC LIMIT 50
    `;
    return Response.json({ conversations });
  } catch (error) {
    return serverError(error);
  }
}

export async function POST(request: Request) {
  const user = await currentUser();
  if (!user) return errorResponse("Sign in to use your money coach.", 401);
  if (!process.env.OPENAI_API_KEY) {
    return errorResponse("AI Money Coach is not configured. Add OPENAI_API_KEY and OPENAI_MODEL on the server to enable it.", 503);
  }
  const parsed = requestSchema.safeParse(await readJson(request));
  if (!parsed.success) return errorResponse("Enter a question of up to 2,000 characters.", 400);

  try {
    const sql = getDatabase();
    const [profile] = await sql`
      SELECT monthly_income::text AS "monthlyIncome", current_balance::text AS "currentBalance",
             fixed_obligations::text AS "fixedObligations", essential_expenses::text AS "essentialExpenses",
             savings_commitment::text AS "savingsCommitment", planned_expenses::text AS "plannedExpenses",
             payday_day AS "paydayDay"
      FROM finance_profiles WHERE user_id = ${user.id}
    `;
    const [spending] = await sql`
      SELECT COALESCE(SUM(amount), 0)::text AS amount FROM transactions
      WHERE user_id = ${user.id} AND type = 'EXPENSE'
        AND occurred_at >= date_trunc('month', CURRENT_DATE)::date
        AND occurred_at < (date_trunc('month', CURRENT_DATE) + interval '1 month')::date
    `;
    const [transactions] = await sql`
      SELECT COALESCE(SUM(amount) FILTER (WHERE type = 'INCOME'), 0)::text AS income,
             COALESCE(SUM(amount) FILTER (WHERE type = 'EXPENSE'), 0)::text AS expenses
      FROM transactions WHERE user_id = ${user.id}
        AND occurred_at >= date_trunc('month', CURRENT_DATE)::date
        AND occurred_at < (date_trunc('month', CURRENT_DATE) + interval '1 month')::date
    `;

    let conversationId = parsed.data.conversationId;
    if (conversationId) {
      const [conversation] = await sql`
        SELECT id FROM ai_conversations WHERE id = ${conversationId} AND user_id = ${user.id}
      `;
      if (!conversation) return errorResponse("Conversation not found.", 404);
    } else {
      const [conversation] = await sql`
        INSERT INTO ai_conversations (user_id, title)
        VALUES (${user.id}, ${parsed.data.message.slice(0, 120)})
        RETURNING id
      `;
      conversationId = conversation.id;
    }
    const activeConversationId = conversationId;
    if (!activeConversationId) throw new Error("Unable to create the AI conversation.");

    await sql`
      INSERT INTO ai_messages (conversation_id, role, content)
      VALUES (${activeConversationId}, 'USER', ${parsed.data.message})
    `;
    const history = await sql`
      SELECT role, content FROM ai_messages
      WHERE conversation_id = ${activeConversationId}
      ORDER BY created_at DESC LIMIT 20
    `;

    const financialContext = profile ? {
      profile,
      currentMonthRecordedIncome: transactions.income,
      currentMonthRecordedExpenses: transactions.expenses,
      recordedExpensesThisMonth: spending.amount,
    } : {
      note: "The user has not configured a financial profile. Do not infer their income, balances, or account details.",
      recordedIncomeThisMonth: transactions.income,
      recordedExpensesThisMonth: transactions.expenses,
    };
    const safeBudget = profile && parseMoneyToMinorUnits(profile.monthlyIncome) > 0n
      ? calculateSafeToSpend({
          monthlyIncomePaise: parseMoneyToMinorUnits(profile.monthlyIncome),
          fixedObligationsPaise: parseMoneyToMinorUnits(profile.fixedObligations),
          essentialExpensesPaise: parseMoneyToMinorUnits(profile.essentialExpenses),
          savingsCommitmentPaise: parseMoneyToMinorUnits(profile.savingsCommitment),
          plannedExpensesPaise: parseMoneyToMinorUnits(profile.plannedExpenses),
          discretionarySpentPaise: parseMoneyToMinorUnits(spending.amount),
          daysUntilPayday: 30,
        })
      : null;

    const upstream = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: ["Bearer", process.env.OPENAI_API_KEY].join(" "),
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(60_000),
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        stream: true,
        messages: [
          {
            role: "system",
            content: `You are PaisaPilot, a cautious Indian personal-finance explainer. Use ₹ and INR. Only state personal figures supplied in this trusted server context. Never claim access to banks. Never invent calculated values: ${JSON.stringify({
              financialContext,
              safeToSpendPaise: safeBudget?.safeToSpendPaise.toString() ?? null,
            })}. Clearly identify missing data, assumptions, and uncertainty. Do not recommend specific investments or financial products, execute transactions, or present yourself as a financial adviser. Organize helpful answers into: Understanding your situation; Financial calculation; Potential consequences; Alternatives; Next steps. Keep the answer concise.`,
          },
          ...history.reverse().map((message) => ({
            role: message.role === "USER" ? "user" : "assistant",
            content: message.content,
          })),
        ],
      }),
    });

    if (!upstream.ok || !upstream.body) {
      console.error("AI provider request failed.", { status: upstream.status });
      return errorResponse("The AI provider could not complete this request. Try again later.", 502);
    }

    const encoder = new TextEncoder();
    const reader = upstream.body.getReader();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        let pending = "";
        let answer = "";
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            pending += new TextDecoder().decode(value, { stream: true });
            const lines = pending.split("\n");
            pending = lines.pop() ?? "";
            for (const line of lines) {
              if (!line.startsWith("data: ")) continue;
              const payload = line.slice(6);
              if (payload === "[DONE]") continue;
              try {
                const delta = JSON.parse(payload).choices?.[0]?.delta?.content;
                if (typeof delta === "string" && delta) {
                  answer += delta;
                  controller.enqueue(encoder.encode(`data: ${JSON.stringify({ text: delta })}\n\n`));
                }
              } catch {
                continue;
              }
            }
          }
          await sql`
            INSERT INTO ai_messages (conversation_id, role, content)
            VALUES (${activeConversationId}, 'ASSISTANT', ${answer.slice(0, 20_000)})
          `;
          await sql`UPDATE ai_conversations SET updated_at = now() WHERE id = ${activeConversationId} AND user_id = ${user.id}`;
          controller.enqueue(encoder.encode(`event: done\ndata: ${JSON.stringify({ conversationId: activeConversationId })}\n\n`));
          controller.close();
        } catch {
          controller.enqueue(encoder.encode(`event: error\ndata: ${JSON.stringify({ error: "The response was interrupted. Please try again." })}\n\n`));
          controller.close();
        } finally {
          reader.releaseLock();
        }
      },
    });
    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (error) {
    return serverError(error);
  }
}
