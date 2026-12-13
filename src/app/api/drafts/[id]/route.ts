import { handleError, ok } from "@/lib/api";
import { requireSession } from "@/lib/auth";
import { deleteDraft, requireObjectId } from "@/lib/services";

type Ctx = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    requireObjectId(id, "draft");
    const session = await requireSession();
    await deleteDraft(session.userId, id);
    return ok({ deleted: true, id });
  } catch (error) {
    return handleError(error);
  }
}
