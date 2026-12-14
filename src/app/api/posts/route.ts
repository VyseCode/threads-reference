import { handleError, ok, readJson } from "@/lib/api";
import { requireSession } from "@/lib/auth";
import { postCreateSchema } from "@/lib/schemas";
import { createPost } from "@/lib/services";

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const body = postCreateSchema.parse(await readJson(request));
    const post = await createPost(session.userId, {
      content: body.content,
      parentId: body.parentId ?? null,
      quoteOfId: body.quoteOfId ?? null,
      topicSlugs: body.topicSlugs ?? [],
      altText: body.altText ?? "",
      spoiler: body.spoiler ?? false,
      poll: body.poll ?? null,
    });
    return ok({ post }, 201);
  } catch (error) {
    return handleError(error);
  }
}
