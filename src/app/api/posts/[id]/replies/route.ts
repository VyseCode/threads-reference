import { handleError, ok } from "@/lib/api";
import { getSession } from "@/lib/auth";
import { clampLimit } from "@/lib/pagination";
import { getReplies, requireObjectId } from "@/lib/services";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    requireObjectId(id, "post");
    const session = await getSession();
    const url = new URL(request.url);
    const limit = clampLimit(url.searchParams.get("limit"), 20, 50);
    const result = await getReplies(id, session?.userId ?? null, url.searchParams.get("cursor"), limit);
    return ok(result);
  } catch (error) {
    return handleError(error);
  }
}
