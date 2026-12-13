import { handleError, ok } from "@/lib/api";
import { requireSession } from "@/lib/auth";
import { publishDraft, requireObjectId } from "@/lib/services";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(_request: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    requireObjectId(id, "draft");
    const session = await requireSession();
    const post = await publishDraft(session.userId, id);
    return ok({ post }, 201);
  } catch (error) {
    return handleError(error);
  }
}
