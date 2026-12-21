import { currentUser } from "@/lib/server/auth";
import { serverError } from "@/lib/server/http";

export const runtime = "nodejs";

export async function GET() {
  try {
    return Response.json({ user: await currentUser() });
  } catch (error) {
    return serverError(error);
  }
}
