import { handleError, ok } from "@/lib/api";
import { requireSession } from "@/lib/auth";
import { hidePost, requireObjectId } from "@/lib/services";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_request: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    requireObjectId(id, "post");
    const session = await requireSession();
    const post = await hidePost(session.userId, id);
    return ok({ post });
  } catch (error) {
    return handleError(error);
  }
}
