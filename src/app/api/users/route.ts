import { handleError, ok } from "@/lib/api";
import { requireSession } from "@/lib/auth";
import { clampLimit } from "@/lib/pagination";
import { getSuggestedUsers } from "@/lib/services";

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const url = new URL(request.url);
    const limit = clampLimit(url.searchParams.get("limit"), 5, 20);
    const users = await getSuggestedUsers(session.userId, limit);
    return ok({ users });
  } catch (error) {
    return handleError(error);
  }
}
