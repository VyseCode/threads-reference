import { handleError, ok } from "@/lib/api";
import { getSession } from "@/lib/auth";
import { clampLimit } from "@/lib/pagination";
import { getFollowList } from "@/lib/services";

type Ctx = { params: Promise<{ username: string }> };

export async function GET(request: Request, ctx: Ctx) {
  try {
    const { username } = await ctx.params;
    const session = await getSession();
    const url = new URL(request.url);
    const limit = clampLimit(url.searchParams.get("limit"), 20, 50);
    const result = await getFollowList(username, "followers", session?.userId ?? null, limit);
    return ok(result);
  } catch (error) {
    return handleError(error);
  }
}
