import { handleError, ok } from "@/lib/api";
import { getSession } from "@/lib/auth";
import { getConversationTree, requireObjectId } from "@/lib/services";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_request: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    requireObjectId(id, "post");
    const session = await getSession();
    const result = await getConversationTree(id, session?.userId ?? null);
    return ok(result);
  } catch (error) {
    return handleError(error);
  }
}
