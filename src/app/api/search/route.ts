import { handleError, ok } from "@/lib/api";
import { getSession } from "@/lib/auth";
import { searchQuerySchema } from "@/lib/schemas";
import { searchPeople, searchPosts, searchTopics } from "@/lib/services";

export async function GET(request: Request) {
  try {
    const session = await getSession();
    const url = new URL(request.url);
    const parsed = searchQuerySchema.parse({
      q: url.searchParams.get("q") ?? "",
      type: url.searchParams.get("type") ?? "posts",
      limit: url.searchParams.get("limit") ?? undefined,
    });
    if (parsed.type === "people") {
      const users = await searchPeople(parsed.q, session?.userId ?? null, parsed.limit);
      return ok({ type: "people", users });
    }
    if (parsed.type === "topics") {
      const topics = await searchTopics(parsed.q, parsed.limit);
      return ok({
        type: "topics",
        topics: topics.map((t) => ({
          slug: t.slug,
          name: t.name,
          description: t.description,
          postCount: t.postCount,
        })),
      });
    }
    const posts = await searchPosts(parsed.q, session?.userId ?? null, parsed.limit);
    return ok({ type: "posts", posts });
  } catch (error) {
    return handleError(error);
  }
}
