import { handleError, ok } from "@/lib/api";
import { requireSession } from "@/lib/auth";
import { clampLimit } from "@/lib/pagination";
import { getFeed } from "@/lib/services";

export async function GET(request: Request) {
  try {
    const session = await requireSession();
    const url = new URL(request.url);
    const tab = url.searchParams.get("tab") === "following" ? "following" : "foryou";
    const limit = clampLimit(url.searchParams.get("limit"), 20, 50);
    const cursor = url.searchParams.get("cursor");
    const result = await getFeed(session.userId, tab, cursor, limit);
    return ok(result);
  } catch (error) {
    return handleError(error);
  }
}
