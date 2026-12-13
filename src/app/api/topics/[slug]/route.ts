import { handleError, ok } from "@/lib/api";
import { getSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { ApiError } from "@/lib/api";
import { Post, Topic, TopicPost } from "@/lib/models";
import { oid } from "@/lib/serialize";
import { hydratePosts } from "@/lib/services";

type Ctx = { params: Promise<{ slug: string }> };

export async function GET(_request: Request, ctx: Ctx) {
  try {
    const { slug } = await ctx.params;
    await connectDB();
    const topic = await Topic.findOne({ slug: slug.toLowerCase() })
      .select("slug name description postCount")
      .lean();
    if (!topic) throw new ApiError("Topic not found.", 404);

    const session = await getSession();
    const viewerId = session?.userId ?? null;

    const arcRows = await TopicPost.find({ topicSlug: topic.slug })
      .sort({ position: 1 })
      .limit(50)
      .lean();
    const arcIds = arcRows.map((r) => r.postId);
    const arcPosts = arcIds.length
      ? await Post.find({ _id: { $in: arcIds }, hidden: false })
          .select("authorId content parentId rootId quoteOfId depth topicSlugs altText spoiler hidden likeCount replyCount repostCount quoteCount viewCount createdAt")
          .lean()
      : [];
    const arcById = new Map(arcPosts.map((p) => [p._id.toString(), p]));
    const arcOrdered = arcIds
      .map((id) => arcById.get(id.toString()))
      .filter(Boolean) as typeof arcPosts;

    const recent = await Post.find({ topicSlugs: topic.slug, hidden: false })
      .select("authorId content parentId rootId quoteOfId depth topicSlugs altText spoiler hidden likeCount replyCount repostCount quoteCount viewCount createdAt")
      .sort({ createdAt: -1, _id: -1 })
      .limit(20)
      .lean();

    return ok({
      topic: {
        slug: topic.slug,
        name: topic.name,
        description: topic.description,
        postCount: topic.postCount,
      },
      arc: await hydratePosts(arcOrdered, viewerId),
      recent: await hydratePosts(recent, viewerId),
    });
  } catch (error) {
    return handleError(error);
  }
}
