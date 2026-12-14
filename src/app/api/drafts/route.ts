import { handleError, ok, readJson } from "@/lib/api";
import { requireSession } from "@/lib/auth";
import { draftCreateSchema } from "@/lib/schemas";
import { createDraft, listDrafts } from "@/lib/services";

export async function GET() {
  try {
    const session = await requireSession();
    const drafts = await listDrafts(session.userId);
    return ok({ drafts });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const body = draftCreateSchema.parse(await readJson(request));
    const draft = await createDraft(session.userId, {
      content: body.content,
      parentId: body.parentId ?? null,
      quoteOfId: body.quoteOfId ?? null,
      topicSlugs: body.topicSlugs ?? [],
      altText: body.altText ?? "",
      spoiler: body.spoiler ?? false,
      poll: body.poll ?? null,
    });
    return ok({ draft }, 201);
  } catch (error) {
    return handleError(error);
  }
}
