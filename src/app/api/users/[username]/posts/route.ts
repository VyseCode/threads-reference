import { handleError, ok } from "@/lib/api";
import { getSession } from "@/lib/auth";
import { clampLimit } from "@/lib/pagination";
import { getProfilePosts } from "@/lib/services";

type Ctx = { params: Promise<{ username: string }> };

export async function GET(request: Request, ctx: Ctx) {
  try {
    const { username } = await ctx.params;
    const session = await getSession();
    const url = new URL(request.url);
    const rawTab = url.searchParams.get("tab");
    const tab = rawTab === "replies" || rawTab === "reposts" ? rawTab : "posts";
    const limit = clampLimit(url.searchParams.get("limit"), 20, 50);
    const result = await getProfilePosts(
      username,
      tab,
      session?.userId ?? null,
      url.searchParams.get("cursor"),
      limit,
    );
    return ok(result);
  } catch (error) {
    return handleError(error);
  }
}
