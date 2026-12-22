import { getDatabase } from "@/lib/server/db";
import { serverError } from "@/lib/server/http";

export async function GET() {
  try {
    await getDatabase()`SELECT 1`;
    return Response.json({ status: "ok" });
  } catch (error) {
    return serverError(error);
  }
}
