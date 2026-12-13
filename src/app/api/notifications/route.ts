import { handleError, ok } from "@/lib/api";
import { requireSession } from "@/lib/auth";
import { clampLimit } from "@/lib/pagination";
import { getNotifications } from "@/lib/services";

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const url = new URL(request.url);
    const limit = clampLimit(url.searchParams.get("limit"), 20, 50);
    const result = await getNotifications(session.userId, url.searchParams.get("cursor"), limit);
    return ok(result);
  } catch (error) {
    return handleError(error);
  }
}
