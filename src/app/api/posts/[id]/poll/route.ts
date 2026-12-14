import { handleError, ok, readJson } from "@/lib/api";
import { requireSession } from "@/lib/auth";
import { pollVoteSchema } from "@/lib/schemas";
import { requireObjectId, votePoll } from "@/lib/services";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(request: Request, ctx: Ctx) {
  try {
    const { id } = await ctx.params;
    requireObjectId(id, "post");
    const session = await requireSession();
    const body = pollVoteSchema.parse(await readJson(request));
    const post = await votePoll(session.userId, id, body.optionIndex);
    return ok({ post });
  } catch (error) {
    return handleError(error);
  }
}
