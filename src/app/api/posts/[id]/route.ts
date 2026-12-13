import { handleError, ok } from "@/lib/api";
import { getSession } from "@/lib/auth";
import { deletePost, getPostDetail, requireObjectId } from "@/lib/services";
import { requireSession } from "@/lib/auth";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    requireObjectId(id, "post");
    const session = await getSession();
    const result = await getPostDetail(id, session?.userId ?? null);
    return ok(result);
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(_request: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    requireObjectId(id, "post");
    const session = await requireSession();
    await deletePost(session.userId, id);
    return ok({ deleted: true, id });
  } catch (error) {
    return handleError(error);
  }
}
