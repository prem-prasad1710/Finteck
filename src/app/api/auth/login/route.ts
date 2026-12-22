import { z } from "zod";
import { cookies } from "next/headers";
import { createSession, sessionCookieName, sessionCookieOptions } from "@/lib/server/auth";
import { getDatabase } from "@/lib/server/db";
import { errorResponse, readJson, serverError } from "@/lib/server/http";
import { verifyPassword } from "@/lib/server/password";

const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
});

const dummyPasswordHash = `scrypt$${"0".repeat(32)}$${"0".repeat(128)}`;

export async function POST(request: Request) {
  const parsed = loginSchema.safeParse(await readJson(request));
  if (!parsed.success) return errorResponse("Enter a valid email and password.", 400);

  try {
    const sql = getDatabase();
    const [user] = await sql`
      SELECT id, email, name, password_hash
      FROM users
      WHERE email = ${parsed.data.email.toLowerCase()}
      LIMIT 1
    `;
    const passwordMatches = await verifyPassword(
      parsed.data.password,
      user?.password_hash ?? dummyPasswordHash,
    );

    if (!user || !passwordMatches) {
      return errorResponse("Email or password is incorrect.", 401);
    }

    await sql`
      INSERT INTO audit_logs (user_id, action, record_type, record_id)
      VALUES (${user.id}, 'account.signed_in', 'user', ${user.id})
    `;
    const token = await createSession({
      id: String(user.id),
      email: String(user.email),
      name: String(user.name),
    });
    (await cookies()).set(sessionCookieName, token, sessionCookieOptions());
    return Response.json({ user: { id: user.id, email: user.email, name: user.name } });
  } catch (error) {
    return serverError(error);
  }
}
