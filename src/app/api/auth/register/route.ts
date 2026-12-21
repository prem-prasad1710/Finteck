import { z } from "zod";
import { cookies } from "next/headers";
import { createSession, sessionCookieName, sessionCookieOptions } from "@/lib/server/auth";
import { getDatabase } from "@/lib/server/db";
import { errorResponse, readJson, serverError } from "@/lib/server/http";
import { hashPassword } from "@/lib/server/password";

const registrationSchema = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().email().max(254),
  password: z.string().min(12).max(128),
});

export async function POST(request: Request) {
  const parsed = registrationSchema.safeParse(await readJson(request));
  if (!parsed.success) {
    return errorResponse("Enter a name, valid email, and password with at least 12 characters.", 400);
  }

  try {
    const sql = getDatabase();
    const email = parsed.data.email.toLowerCase();
    const passwordHash = await hashPassword(parsed.data.password);
    const user = await sql.begin(async (transaction) => {
      const [created] = await transaction`
        INSERT INTO users (email, name, password_hash)
        VALUES (${email}, ${parsed.data.name}, ${passwordHash})
        RETURNING id, email, name
      `;
      await transaction`INSERT INTO finance_profiles (user_id) VALUES (${created.id})`;
      await transaction`
        INSERT INTO audit_logs (user_id, action, record_type, record_id)
        VALUES (${created.id}, 'account.created', 'user', ${created.id})
      `;
      return created;
    });

    const token = await createSession({
      id: String(user.id),
      email: String(user.email),
      name: String(user.name),
    });
    (await cookies()).set(sessionCookieName, token, sessionCookieOptions());
    return Response.json({ user }, { status: 201 });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
      return errorResponse("An account with this email already exists.", 409);
    }
    return serverError(error);
  }
}
