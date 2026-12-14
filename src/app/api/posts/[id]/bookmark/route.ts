import { handleError, ok } from "@/lib/api";
import { requireSession } from "@/lib/auth";
import { requireObjectId, toggleBookmark } from "@/lib/services";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_request: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    requireObjectId(id, "post");
    const session = await requireSession();
    const result = await toggleBookmark(session.userId, id);
    return ok({ id, ...result });
  } catch (error) {
    return handleError(error);
  }
}
