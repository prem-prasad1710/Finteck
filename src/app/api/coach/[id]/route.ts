import { z } from "zod";
import { currentUser } from "@/lib/server/auth";
import { getDatabase } from "@/lib/server/db";
import { errorResponse, serverError } from "@/lib/server/http";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await currentUser();
  if (!user) return errorResponse("Sign in to view your money coach conversations.", 401);
  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success) return errorResponse("Conversation not found.", 404);
  try {
    const sql = getDatabase();
    const [conversation] = await sql`
      SELECT id, title FROM ai_conversations WHERE id = ${id} AND user_id = ${user.id}
    `;
    if (!conversation) return errorResponse("Conversation not found.", 404);
    const messages = await sql`
      SELECT role, content, created_at AS "createdAt"
      FROM ai_messages WHERE conversation_id = ${id} ORDER BY created_at
    `;
    return Response.json({ conversation, messages });
  } catch (error) {
    return serverError(error);
  }
}
