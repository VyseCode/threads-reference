import { handleError, ok, readJson } from "@/lib/api";
import { requireSession } from "@/lib/auth";
import { quoteCreateSchema } from "@/lib/schemas";
import { createPost, requireObjectId } from "@/lib/services";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(request: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    requireObjectId(id, "post");
    const session = await requireSession();
    const body = quoteCreateSchema.parse(await readJson(request));
    const post = await createPost(session.userId, {
      content: body.content,
      quoteOfId: id,
      altText: body.altText ?? "",
      spoiler: body.spoiler ?? false,
    });
    return ok({ post }, 201);
  } catch (error) {
    return handleError(error);
  }
}
