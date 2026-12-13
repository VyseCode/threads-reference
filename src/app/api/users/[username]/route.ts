import { handleError, ok } from "@/lib/api";
import { getSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { Follow } from "@/lib/models";
import { oid, publicUser } from "@/lib/serialize";
import { canViewAuthorPosts, requireUserByUsername } from "@/lib/services";

type Ctx = { params: Promise<{ username: string }> };

export async function GET(_request: Request, ctx: Ctx) {
  try {
    const { username } = await ctx.params;
    await connectDB();
    const user = await requireUserByUsername(username);
    const session = await getSession();
    const viewerId = session?.userId ?? null;
    let following = false;
    if (viewerId && viewerId !== user._id.toString()) {
      following = Boolean(
        await Follow.exists({ followerId: oid(viewerId), followingId: user._id }),
      );
    }
    const canView = await canViewAuthorPosts(user, viewerId);
    return ok({
      user: { ...publicUser(user), following, canViewPosts: canView },
    });
  } catch (error) {
    return handleError(error);
  }
}
