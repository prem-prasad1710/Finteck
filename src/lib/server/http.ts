export function errorResponse(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

export async function readJson(request: Request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

export function serverError(error: unknown) {
  if (error instanceof Error && error.message === "DATABASE_URL is not configured.") {
    return errorResponse("Financial data storage is not configured.", 503);
  }

  console.error("API request failed.", error);
  return errorResponse("Unable to complete the request.", 500);
}
