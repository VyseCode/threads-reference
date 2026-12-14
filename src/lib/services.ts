import { randomBytes } from "node:crypto";
import { Types } from "mongoose";
import { connectDB } from "@/lib/db";
import { ApiError } from "@/lib/api";
import { publish } from "@/lib/events";
import {
  Draft,
  Follow,
  Like,
  Notification,
  PollVote,
  Post,
  Repost,
  Topic,
  User,
  type NotificationRecord,
  type PostRecord,
  type UserRecord,
} from "@/lib/models";
import {
  cursorFilter,
  decodeCursor,
  encodeCursor,
  type Cursor,
} from "@/lib/pagination";
import {
  deletedPlaceholder,
  escapeRegex,
  hydratePost,
  oid,
  parseMentions,
  parseTopics,
  publicUser,
  type HydratedPost,
} from "@/lib/serialize";

export function requireObjectId(value: string | null, label = "record"): string {
  if (!value || !Types.ObjectId.isValid(value)) {
    throw new ApiError(`A valid ${label} id is required.`, 400);
  }
  return value;
}

export function makeSeedKey(kind: string): string {
  return `local-${kind}-${randomBytes(8).toString("hex")}`;
}

type LeanUser = UserRecord & { _id: Types.ObjectId };
type LeanPost = PostRecord & { _id: Types.ObjectId; createdAt: Date };

const USER_PROJECTION =
  "username displayName avatarColor bio link isPrivate hideCounts followerCount followingCount followingCount postCount notifications email";
const POST_PROJECTION =
  "authorId content parentId rootId quoteOfId depth topicSlugs altText spoiler poll hidden likeCount replyCount repostCount quoteCount viewCount createdAt";

/** Can `viewerId` see posts by `author`? Private accounts: only self + followers. */
export async function canViewAuthorPosts(
  author: LeanUser,
  viewerId: string | null,
): Promise<boolean> {
  if (!author.isPrivate) return true;
  if (!viewerId) return false;
  if (author._id.toString() === viewerId) return true;
  const follow = await Follow.exists({
    followerId: oid(viewerId),
    followingId: author._id,
  });
  return Boolean(follow);
}

export async function getUserByUsername(username: string): Promise<LeanUser | null> {
  await connectDB();
  return (await User.findOne({ username: username.toLowerCase() })
    .select(USER_PROJECTION)
    .lean()) as LeanUser | null;
}

export async function requireUserByUsername(username: string): Promise<LeanUser> {
  const user = await getUserByUsername(username);
  if (!user) throw new ApiError("User not found.", 404);
  return user;
}

/** Batched hydration: authors + like/repost state + quote embeds in ≤4 queries. */
export async function hydratePosts(
  posts: LeanPost[],
  viewerId: string | null,
): Promise<HydratedPost[]> {
  if (posts.length === 0) return [];
  const authorIds = [
    ...new Set(
      posts.map((p) => p.authorId?.toString()).filter((v): v is string => Boolean(v)),
    ),
  ];
  const quoteIds = [
    ...new Set(
      posts
        .map((p) => p.quoteOfId?.toString())
        .filter((v): v is string => Boolean(v)),
    ),
  ];
  const allAuthorIds = [...new Set([...authorIds, ...quoteIds])];

  const [authors, liked, reposted, pollVotes, quotes] = await Promise.all([
    User.find({ _id: { $in: allAuthorIds.map(oid) } })
      .select("username displayName avatarColor")
      .lean(),
    viewerId
      ? Like.find({
          userId: oid(viewerId),
          postId: { $in: posts.map((p) => p._id) },
        })
          .select("postId")
          .lean()
      : Promise.resolve([]),
    viewerId
      ? Repost.find({
          userId: oid(viewerId),
          postId: { $in: posts.map((p) => p._id) },
        })
          .select("postId")
          .lean()
      : Promise.resolve([]),
    viewerId
      ? PollVote.find({
          userId: oid(viewerId),
          postId: { $in: posts.map((p) => p._id) },
        })
          .select("postId optionIndex")
          .lean()
      : Promise.resolve([]),
    quoteIds.length > 0
      ? Post.find({ _id: { $in: quoteIds.map(oid) } }).select(POST_PROJECTION).lean()
      : Promise.resolve([]),
  ]);

  const authorMap = new Map<string, LeanUser>(
    (authors as LeanUser[]).map((a) => [a._id.toString(), a]),
  );
  const likedIds = new Set(
    (liked as { postId: Types.ObjectId }[]).map((l) => l.postId.toString()),
  );
  const repostedIds = new Set(
    (reposted as { postId: Types.ObjectId }[]).map((r) => r.postId.toString()),
  );
  const quoteMap = new Map<string, LeanPost>(
    (quotes as LeanPost[]).map((q) => [q._id.toString(), q]),
  );
  const pollVoteMap = new Map<string, number>(
    (pollVotes as { postId: Types.ObjectId; optionIndex: number }[]).map((v) => [
      v.postId.toString(),
      v.optionIndex,
    ]),
  );

  return posts.map((post) => {
    let quote: HydratedPost | null = null;
    if (post.quoteOfId) {
      const qid = post.quoteOfId.toString();
      const qp = quoteMap.get(qid);
      quote = qp
        ? hydratePost(qp, authorMap, likedIds, repostedIds, viewerId, null, pollVoteMap)
        : deletedPlaceholder(qid);
    }
    return hydratePost(post, authorMap, likedIds, repostedIds, viewerId, quote, pollVoteMap);
  });
}

export async function loadVisiblePost(
  postId: string,
  viewerId: string | null,
): Promise<LeanPost> {
  await connectDB();
  const post = (await Post.findById(postId).select(POST_PROJECTION).lean()) as LeanPost | null;
  if (!post) throw new ApiError("Post not found.", 404);
  if (post.hidden && post.authorId.toString() !== viewerId) {
    throw new ApiError("Post not found.", 404);
  }
  const author = (await User.findById(post.authorId)
    .select("isPrivate")
    .lean()) as LeanUser | null;
  if (author && !(await canViewAuthorPosts(author, viewerId))) {
    throw new ApiError("Post not found.", 404);
  }
  return post;
}

async function notify(
  recipientId: string,
  actorId: string,
  type: NotificationRecord["type"],
  postId: string | null,
): Promise<void> {
  if (recipientId === actorId) return;
  const recipient = (await User.findById(recipientId)
    .select("notifications")
    .lean()) as LeanUser | null;
  if (!recipient) return;
  const prefs = recipient.notifications;
  const allowed =
    type === "like"
      ? prefs.likes
      : type === "reply"
        ? prefs.replies
        : type === "follow"
          ? prefs.follows
          : type === "mention"
            ? prefs.mentions
            : prefs.reposts;
  if (!allowed) return;
  await Notification.create({
    seedKey: makeSeedKey(`notif-${type}`),
    userId: oid(recipientId),
    actorId: oid(actorId),
    type,
    postId: postId ? oid(postId) : null,
    read: false,
  });
}

async function ensureTopics(slugs: string[]): Promise<string[]> {
  const clean = [...new Set(slugs.map((s) => s.toLowerCase().trim()).filter(Boolean))].slice(0, 5);
  for (const slug of clean) {
    await Topic.findOneAndUpdate(
      { slug },
      { $setOnInsert: { seedKey: makeSeedKey("topic"), slug, name: slug, description: "", postCount: 0 } },
      { upsert: true },
    );
  }
  return clean;
}

export type CreatePostInput = {
  content: string;
  parentId?: string | null;
  quoteOfId?: string | null;
  topicSlugs?: string[];
  altText?: string;
  spoiler?: boolean;
  poll?: { options: string[]; durationHours: number } | null;
};

export async function createPost(
  actorId: string,
  input: CreatePostInput,
): Promise<HydratedPost> {
  await connectDB();
  let parent: LeanPost | null = null;
  let depth = 0;
  let rootId: Types.ObjectId | null = null;

  if (input.parentId) {
    parent = await loadVisiblePost(input.parentId, actorId);
    depth = Math.min(20, parent.depth + 1);
    rootId = parent.rootId ?? parent._id;
  }
  let quoteOf: LeanPost | null = null;
  if (input.quoteOfId) {
    quoteOf = await loadVisiblePost(input.quoteOfId, actorId);
  }

  const topics = await ensureTopics([
    ...(input.topicSlugs ?? []),
    ...parseTopics(input.content),
  ]);

  const post = await Post.create({
    seedKey: makeSeedKey("post"),
    authorId: oid(actorId),
    content: input.content,
    parentId: input.parentId ? oid(input.parentId) : null,
    rootId,
    quoteOfId: input.quoteOfId ? oid(input.quoteOfId) : null,
    depth,
    topicSlugs: topics,
    altText: input.altText ?? "",
    spoiler: input.spoiler ?? false,
    poll: input.poll
      ? {
          options: input.poll.options,
          voteCounts: input.poll.options.map(() => 0),
          endsAt: new Date(Date.now() + input.poll.durationHours * 60 * 60 * 1000),
          totalVotes: 0,
        }
      : null,
    hidden: false,
    likeCount: 0,
    replyCount: 0,
    repostCount: 0,
    quoteCount: 0,
    viewCount: 0,
  });

  const postId = post._id.toString();
  await User.findByIdAndUpdate(oid(actorId), { $inc: { postCount: 1 } });
  if (parent) {
    await Post.findByIdAndUpdate(parent._id, { $inc: { replyCount: 1 } });
    await notify(parent.authorId.toString(), actorId, "reply", postId);
  }
  if (quoteOf) {
    await Post.findByIdAndUpdate(quoteOf._id, { $inc: { quoteCount: 1 } });
    await notify(quoteOf.authorId.toString(), actorId, "quote", postId);
  }
  for (const slug of topics) {
    await Topic.findOneAndUpdate({ slug }, { $inc: { postCount: 1 } });
  }
  // Mentions (skip the parent author — they already got a reply notification).
  const mentions = parseMentions(input.content);
  for (const handle of mentions.slice(0, 10)) {
    if (handle === (await User.findById(oid(actorId)).select("username").lean() as LeanUser | null)?.username) continue;
    const mentioned = await getUserByUsername(handle);
    if (!mentioned) continue;
    if (parent && mentioned._id.toString() === parent.authorId.toString()) continue;
    if (quoteOf && mentioned._id.toString() === quoteOf.authorId.toString()) continue;
    await notify(mentioned._id.toString(), actorId, "mention", postId);
  }

  publish({ type: "post.created", entity: "post", entityId: postId, actorId });
  const lean = (await Post.findById(post._id).select(POST_PROJECTION).lean()) as LeanPost;
  const [hydrated] = await hydratePosts([lean], actorId);
  return hydrated;
}

export async function toggleLike(
  actorId: string,
  postId: string,
): Promise<{ liked: boolean; likeCount: number }> {
  await connectDB();
  const post = await loadVisiblePost(postId, actorId);
  const existing = await Like.findOne({ userId: oid(actorId), postId: oid(postId) });
  if (existing) {
    await Like.deleteOne({ _id: existing._id });
    const updated = await Post.findByIdAndUpdate(
      oid(postId),
      { $inc: { likeCount: -1 } },
      { returnDocument: "after" },
    );
    publish({ type: "post.unliked", entity: "post", entityId: postId, actorId });
    return { liked: false, likeCount: Math.max(0, updated?.likeCount ?? post.likeCount - 1) };
  }
  await Like.create({
    seedKey: makeSeedKey("like"),
    userId: oid(actorId),
    postId: oid(postId),
  });
  const updated = await Post.findByIdAndUpdate(
    oid(postId),
    { $inc: { likeCount: 1 } },
    { returnDocument: "after" },
  );
  await notify(post.authorId.toString(), actorId, "like", postId);
  publish({ type: "post.liked", entity: "post", entityId: postId, actorId });
  return { liked: true, likeCount: updated?.likeCount ?? post.likeCount + 1 };
}

export async function toggleRepost(
  actorId: string,
  postId: string,
): Promise<{ reposted: boolean; repostCount: number }> {
  await connectDB();
  const post = await loadVisiblePost(postId, actorId);
  const existing = await Repost.findOne({ userId: oid(actorId), postId: oid(postId) });
  if (existing) {
    await Repost.deleteOne({ _id: existing._id });
    const updated = await Post.findByIdAndUpdate(
      oid(postId),
      { $inc: { repostCount: -1 } },
      { returnDocument: "after" },
    );
    publish({ type: "post.unreposted", entity: "post", entityId: postId, actorId });
    return { reposted: false, repostCount: Math.max(0, updated?.repostCount ?? post.repostCount - 1) };
  }
  await Repost.create({
    seedKey: makeSeedKey("repost"),
    userId: oid(actorId),
    postId: oid(postId),
  });
  const updated = await Post.findByIdAndUpdate(
    oid(postId),
    { $inc: { repostCount: 1 } },
    { returnDocument: "after" },
  );
  await notify(post.authorId.toString(), actorId, "repost", postId);
  publish({ type: "post.reposted", entity: "post", entityId: postId, actorId });
  return { reposted: true, repostCount: updated?.repostCount ?? post.repostCount + 1 };
}

/**
 * Cast or change a poll vote. One vote per user (unique {userId, postId});
 * changing is allowed until the poll closes, after which results freeze.
 * Visibility goes through loadVisiblePost so private-author polls respect
 * the same rules as the post itself. Returns the refreshed hydrated post.
 */
export async function votePoll(
  actorId: string,
  postId: string,
  optionIndex: number,
): Promise<HydratedPost> {
  await connectDB();
  const post = await loadVisiblePost(postId, actorId);
  if (!post.poll) throw new ApiError("This post has no poll.", 400);
  if (optionIndex < 0 || optionIndex >= post.poll.options.length) {
    throw new ApiError("Choose a valid poll option.", 400);
  }
  const endsAt = post.poll.endsAt instanceof Date ? post.poll.endsAt : new Date(post.poll.endsAt);
  if (endsAt.getTime() <= Date.now()) {
    throw new ApiError("This poll has ended.", 400, "poll_closed");
  }

  const existing = await PollVote.findOne({ userId: oid(actorId), postId: oid(postId) });
  if (existing) {
    if (existing.optionIndex === optionIndex) {
      const lean = (await Post.findById(oid(postId)).select(POST_PROJECTION).lean()) as LeanPost;
      const [hydrated] = await hydratePosts([lean], actorId);
      return hydrated;
    }
    const previousIndex = existing.optionIndex;
    existing.optionIndex = optionIndex;
    await existing.save();
    // Recount every bucket from the vote rows (source of truth) so a change
    // can never drift the denormalized counters.
    void previousIndex;
    const rows = await PollVote.find({ postId: oid(postId) }).select("optionIndex").lean();
    const counts = post.poll.options.map(() => 0);
    for (const row of rows) counts[row.optionIndex] = (counts[row.optionIndex] ?? 0) + 1;
    await Post.findByIdAndUpdate(oid(postId), {
      $set: { "poll.voteCounts": counts, "poll.totalVotes": rows.length },
    });
    publish({ type: "poll.vote_changed", entity: "post", entityId: postId, actorId });
  } else {
    try {
      await PollVote.create({
        seedKey: makeSeedKey("pollvote"),
        userId: oid(actorId),
        postId: oid(postId),
        optionIndex,
      });
    } catch (error) {
      if (error && typeof error === "object" && (error as { code?: unknown }).code === 11000) {
        throw new ApiError("You have already voted on this poll.", 409, "conflict");
      }
      throw error;
    }
    await Post.findByIdAndUpdate(oid(postId), {
      $inc: { [`poll.voteCounts.${optionIndex}`]: 1, "poll.totalVotes": 1 },
    });
    publish({ type: "poll.voted", entity: "post", entityId: postId, actorId });
  }

  const lean = (await Post.findById(oid(postId)).select(POST_PROJECTION).lean()) as LeanPost;
  const [hydrated] = await hydratePosts([lean], actorId);
  return hydrated;
}

export async function deletePost(actorId: string, postId: string): Promise<void> {
  await connectDB();
  const post = (await Post.findById(postId).select("_id authorId parentId").lean()) as {
    _id: Types.ObjectId;
    authorId: Types.ObjectId;
    parentId: Types.ObjectId | null;
  } | null;
  // Ownership hiding: non-author gets 404, never 403.
  if (!post || post.authorId.toString() !== actorId) {
    throw new ApiError("Post not found.", 404);
  }
  await Post.findByIdAndDelete(oid(postId));
  await Like.deleteMany({ postId: oid(postId) });
  await Repost.deleteMany({ postId: oid(postId) });
  await PollVote.deleteMany({ postId: oid(postId) });
  await User.findByIdAndUpdate(oid(actorId), { $inc: { postCount: -1 } });
  if (post.parentId) {
    await Post.findByIdAndUpdate(post.parentId, { $inc: { replyCount: -1 } });
  }
  publish({ type: "post.deleted", entity: "post", entityId: postId, actorId });
}

export async function hidePost(actorId: string, postId: string): Promise<HydratedPost> {
  await connectDB();
  const post = (await Post.findById(postId).select("_id authorId").lean()) as {
    _id: Types.ObjectId;
    authorId: Types.ObjectId;
  } | null;
  if (!post || post.authorId.toString() !== actorId) {
    throw new ApiError("Post not found.", 404);
  }
  await Post.findByIdAndUpdate(oid(postId), { hidden: true });
  publish({ type: "post.hidden", entity: "post", entityId: postId, actorId });
  const lean = (await Post.findById(oid(postId)).select(POST_PROJECTION).lean()) as LeanPost;
  const [hydrated] = await hydratePosts([lean], actorId);
  return hydrated;
}

export async function recordView(actorId: string, postId: string): Promise<number> {
  await connectDB();
  const post = await loadVisiblePost(postId, actorId);
  if (post.authorId.toString() === actorId) return post.viewCount;
  const updated = await Post.findByIdAndUpdate(
    oid(postId),
    { $inc: { viewCount: 1 } },
    { returnDocument: "after" },
  );
  return updated?.viewCount ?? post.viewCount + 1;
}

export async function toggleFollow(
  actorId: string,
  targetUsername: string,
): Promise<{ following: boolean; followerCount: number }> {
  await connectDB();
  const target = await requireUserByUsername(targetUsername);
  if (target._id.toString() === actorId) {
    throw new ApiError("You cannot follow yourself.", 400);
  }
  const existing = await Follow.findOne({
    followerId: oid(actorId),
    followingId: target._id,
  });
  if (existing) {
    await Follow.deleteOne({ _id: existing._id });
    await User.findByIdAndUpdate(target._id, { $inc: { followerCount: -1 } });
    await User.findByIdAndUpdate(oid(actorId), { $inc: { followingCount: -1 } });
    publish({ type: "user.unfollowed", entity: "user", entityId: target._id.toString(), actorId });
    const fresh = (await User.findById(target._id).select("followerCount").lean()) as LeanUser;
    return { following: false, followerCount: Math.max(0, fresh.followerCount) };
  }
  await Follow.create({
    seedKey: makeSeedKey("follow"),
    followerId: oid(actorId),
    followingId: target._id,
  });
  await User.findByIdAndUpdate(target._id, { $inc: { followerCount: 1 } });
  await User.findByIdAndUpdate(oid(actorId), { $inc: { followingCount: 1 } });
  await notify(target._id.toString(), actorId, "follow", null);
  publish({ type: "user.followed", entity: "user", entityId: target._id.toString(), actorId });
  const fresh = (await User.findById(target._id).select("followerCount").lean()) as LeanUser;
  return { following: true, followerCount: fresh.followerCount };
}

export async function getFeed(
  viewerId: string,
  tab: "foryou" | "following",
  cursorRaw: string | null,
  limit: number,
): Promise<{ posts: HydratedPost[]; nextCursor: string | null }> {
  await connectDB();
  const cursor: Cursor | null = decodeCursor(cursorRaw);
  const filter: Record<string, unknown> = { hidden: false, ...cursorFilter(cursor) };

  if (tab === "following") {
    const follows = await Follow.find({ followerId: oid(viewerId) })
      .select("followingId")
      .lean();
    const ids = follows.map((f) => f.followingId);
    ids.push(oid(viewerId));
    filter.authorId = { $in: ids };
  }

  // Private-author filtering: exclude private authors the viewer does not
  // follow (and is not) BEFORE pagination so pages never come back short.
  // Bounded: one author lookup + one follow lookup, then a single $nin filter.
  const privateAuthors = (await User.find({ isPrivate: true, _id: { $ne: oid(viewerId) } })
    .select("_id")
    .lean()) as LeanUser[];
  if (privateAuthors.length > 0) {
    const followed = await Follow.find({
      followerId: oid(viewerId),
      followingId: { $in: privateAuthors.map((a) => a._id) },
    })
      .select("followingId")
      .lean();
    const allowed = new Set(followed.map((f) => f.followingId.toString()));
    const blocked = privateAuthors
      .map((a) => a._id.toString())
      .filter((id) => !allowed.has(id));
    if (blocked.length > 0) {
      filter.authorId = filter.authorId
        ? { $in: (filter.authorId as { $in: Types.ObjectId[] }).$in.filter((id) => !blocked.includes(id.toString())) }
        : { $nin: blocked.map(oid) };
    }
  }

  const rows = (await Post.find(filter)
    .select(POST_PROJECTION)
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit + 1)
    .lean()) as LeanPost[];

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const last = page[page.length - 1];
  return {
    posts: await hydratePosts(page, viewerId),
    nextCursor: hasMore && last ? encodeCursor(last.createdAt, last._id.toString()) : null,
  };
}

export async function getPostDetail(
  postId: string,
  viewerId: string | null,
): Promise<{ post: HydratedPost; ancestors: HydratedPost[] }> {
  await connectDB();
  const post = await loadVisiblePost(postId, viewerId);
  const ancestorIds: string[] = [];
  let cursor: Types.ObjectId | null = post.parentId;
  while (cursor && ancestorIds.length < 20) {
    ancestorIds.push(cursor.toString());
    const parent = (await Post.findById(cursor).select("parentId").lean()) as {
      parentId: Types.ObjectId | null;
    } | null;
    if (!parent) break;
    cursor = parent.parentId;
  }
  const ancestorPosts = ancestorIds.length
    ? ((await Post.find({ _id: { $in: ancestorIds.map(oid) } })
        .select(POST_PROJECTION)
        .lean()) as LeanPost[])
    : [];
  const byId = new Map(ancestorPosts.map((p) => [p._id.toString(), p]));
  const ordered = ancestorIds
    .map((id) => byId.get(id))
    .filter((p): p is LeanPost => Boolean(p))
    .reverse();
  const [hydratedPost] = await hydratePosts([post], viewerId);
  return { post: hydratedPost, ancestors: await hydratePosts(ordered, viewerId) };
}

export async function getReplies(
  postId: string,
  viewerId: string | null,
  cursorRaw: string | null,
  limit: number,
): Promise<{ posts: HydratedPost[]; nextCursor: string | null }> {
  await connectDB();
  await loadVisiblePost(postId, viewerId);
  const cursor: Cursor | null = decodeCursor(cursorRaw);
  const filter: Record<string, unknown> = {
    parentId: oid(postId),
    hidden: false,
    ...(cursor
      ? {
          $or: [
            { createdAt: { $gt: new Date(cursor.createdAt) } },
            { createdAt: new Date(cursor.createdAt), _id: { $gt: cursor.id } },
          ],
        }
      : {}),
  };
  const rows = (await Post.find(filter)
    .select(POST_PROJECTION)
    .sort({ createdAt: 1, _id: 1 })
    .limit(limit + 1)
    .lean()) as LeanPost[];
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const last = page[page.length - 1];
  return {
    posts: await hydratePosts(page, viewerId),
    nextCursor: hasMore && last ? encodeCursor(last.createdAt, last._id.toString()) : null,
  };
}

/** ★ Conversation tree: full descendant set of a root, depth-first, capped. */
export async function getConversationTree(
  postId: string,
  viewerId: string | null,
): Promise<{ root: HydratedPost; nodes: HydratedPost[] }> {
  await connectDB();
  const root = await loadVisiblePost(postId, viewerId);
  const rootKey = root.rootId ?? root._id;
  const rows = (await Post.find({
    $or: [{ _id: root._id }, { rootId: rootKey }],
    hidden: false,
  })
    .select(POST_PROJECTION)
    .sort({ createdAt: 1, _id: 1 })
    .limit(201)
    .lean()) as LeanPost[];

  const byParent = new Map<string, LeanPost[]>();
  for (const row of rows) {
    const key = row.parentId ? row.parentId.toString() : "root";
    const list = byParent.get(key) ?? [];
    list.push(row);
    byParent.set(key, list);
  }
  const ordered: LeanPost[] = [];
  const visit = (node: LeanPost, depth: number) => {
    if (ordered.length >= 200) return;
    ordered.push({ ...node, depth: Math.min(depth, 20) });
    for (const child of byParent.get(node._id.toString()) ?? []) {
      visit(child, depth + 1);
    }
  };
  visit(root, root.depth);
  const [hydratedRoot] = await hydratePosts([root], viewerId);
  return { root: hydratedRoot, nodes: await hydratePosts(ordered, viewerId) };
}

export async function getProfilePosts(
  username: string,
  tab: "posts" | "replies" | "reposts",
  viewerId: string | null,
  cursorRaw: string | null,
  limit: number,
): Promise<{ user: ReturnType<typeof publicUser>; posts: HydratedPost[]; nextCursor: string | null }> {
  await connectDB();
  const user = await requireUserByUsername(username);
  // Private accounts: non-followers get an empty list (UI shows the lock state).
  if (!(await canViewAuthorPosts(user, viewerId))) {
    return { user: publicUser(user), posts: [], nextCursor: null };
  }
  const cursor: Cursor | null = decodeCursor(cursorRaw);
  const base = cursorFilter(cursor);

  if (tab === "reposts") {
    const reposts = await Repost.find({ userId: user._id, ...cursorFilter(cursor) })
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit + 1)
      .lean();
    const postIds = reposts.map((r) => r.postId);
    const posts = postIds.length
      ? ((await Post.find({ _id: { $in: postIds }, hidden: false })
          .select(POST_PROJECTION)
          .lean()) as LeanPost[])
      : [];
    const byId = new Map(posts.map((p) => [p._id.toString(), p]));
    const ordered = postIds
      .map((id) => byId.get(id.toString()))
      .filter((p): p is LeanPost => Boolean(p));
    const hasMore = reposts.length > limit;
    const page = hasMore ? ordered.slice(0, limit) : ordered;
    const lastRepost = reposts[Math.min(limit, reposts.length) - 1];
    return {
      user: publicUser(user),
      posts: await hydratePosts(page, viewerId),
      nextCursor:
        hasMore && lastRepost
          ? encodeCursor(lastRepost.createdAt, lastRepost._id.toString())
          : null,
    };
  }

  const filter: Record<string, unknown> = {
    authorId: user._id,
    hidden: false,
    ...base,
  };
  if (tab === "posts") filter.parentId = null;
  else filter.parentId = { $ne: null };

  const rows = (await Post.find(filter)
    .select(POST_PROJECTION)
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit + 1)
    .lean()) as LeanPost[];
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const last = page[page.length - 1];
  return {
    user: publicUser(user),
    posts: await hydratePosts(page, viewerId),
    nextCursor: hasMore && last ? encodeCursor(last.createdAt, last._id.toString()) : null,
  };
}

export async function getFollowList(
  username: string,
  kind: "followers" | "following",
  viewerId: string | null,
  limit: number,
): Promise<{ user: ReturnType<typeof publicUser>; users: (ReturnType<typeof publicUser> & { following: boolean })[] }> {
  await connectDB();
  const user = await requireUserByUsername(username);
  const filter =
    kind === "followers" ? { followingId: user._id } : { followerId: user._id };
  const field = kind === "followers" ? "followerId" : "followingId";
  const rows = await Follow.find(filter)
    .select(field)
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit)
    .lean();
  const ids = rows.map((r) => (r as unknown as Record<string, Types.ObjectId>)[field]);
  const users = ids.length
    ? ((await User.find({ _id: { $in: ids } }).select(USER_PROJECTION).lean()) as LeanUser[])
    : [];
  const byId = new Map(users.map((u) => [u._id.toString(), u]));
  const ordered = ids
    .map((id) => byId.get(id.toString()))
    .filter((u): u is LeanUser => Boolean(u));

  let followingSet = new Set<string>();
  if (viewerId && ordered.length > 0) {
    const rels = await Follow.find({
      followerId: oid(viewerId),
      followingId: { $in: ordered.map((u) => u._id) },
    })
      .select("followingId")
      .lean();
    followingSet = new Set(rels.map((r) => r.followingId.toString()));
  }
  return {
    user: publicUser(user),
    users: ordered.map((u) => ({
      ...publicUser(u),
      following: followingSet.has(u._id.toString()),
    })),
  };
}

export async function searchPeople(
  q: string,
  viewerId: string | null,
  limit: number,
): Promise<(ReturnType<typeof publicUser> & { following: boolean })[]> {
  await connectDB();
  const pattern = new RegExp(escapeRegex(q), "i");
  const users = (await User.find({
    $or: [{ username: pattern }, { displayName: pattern }],
  })
    .select(USER_PROJECTION)
    .limit(limit)
    .lean()) as LeanUser[];
  let followingSet = new Set<string>();
  if (viewerId && users.length > 0) {
    const rels = await Follow.find({
      followerId: oid(viewerId),
      followingId: { $in: users.map((u) => u._id) },
    })
      .select("followingId")
      .lean();
    followingSet = new Set(rels.map((r) => r.followingId.toString()));
  }
  return users.map((u) => ({
    ...publicUser(u),
    following: followingSet.has(u._id.toString()),
  }));
}

export async function searchPosts(
  q: string,
  viewerId: string | null,
  limit: number,
): Promise<HydratedPost[]> {
  await connectDB();
  const pattern = new RegExp(escapeRegex(q), "i");
  const rows = (await Post.find({ content: pattern, hidden: false })
    .select(POST_PROJECTION)
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit)
    .lean()) as LeanPost[];
  return hydratePosts(rows, viewerId);
}

export async function searchTopics(q: string, limit: number) {
  await connectDB();
  const pattern = new RegExp(escapeRegex(q), "i");
  return Topic.find({ $or: [{ slug: pattern }, { name: pattern }] })
    .select("slug name description postCount")
    .limit(limit)
    .lean();
}

export async function getSuggestedUsers(viewerId: string, limit: number) {
  await connectDB();
  const follows = await Follow.find({ followerId: oid(viewerId) })
    .select("followingId")
    .lean();
  const followedIds = new Set(follows.map((f) => f.followingId.toString()));
  const users = (await User.find({ _id: { $ne: oid(viewerId) } })
    .select(USER_PROJECTION)
    .sort({ followerCount: -1, _id: 1 })
    .limit(limit + followedIds.size + 5)
    .lean()) as LeanUser[];
  return users
    .filter((u) => !followedIds.has(u._id.toString()))
    .slice(0, limit)
    .map((u) => ({ ...publicUser(u), following: false }));
}

export async function getNotifications(
  userId: string,
  cursorRaw: string | null,
  limit: number,
): Promise<{
  notifications: {
    id: string;
    type: string;
    read: boolean;
    createdAt: string;
    actor: { id: string; username: string; displayName: string; avatarColor: string } | null;
    post: HydratedPost | null;
  }[];
  unreadCount: number;
  nextCursor: string | null;
}> {
  await connectDB();
  const cursor: Cursor | null = decodeCursor(cursorRaw);
  const rows = (await Notification.find({
    userId: oid(userId),
    ...cursorFilter(cursor),
  })
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit + 1)
    .lean()) as (NotificationRecord & { _id: Types.ObjectId; createdAt: Date })[];

  const actorIds = [...new Set(rows.map((r) => r.actorId.toString()))];
  const postIds = [
    ...new Set(rows.map((r) => r.postId?.toString()).filter((v): v is string => Boolean(v))),
  ];
  const [actors, posts] = await Promise.all([
    actorIds.length
      ? User.find({ _id: { $in: actorIds.map(oid) } })
          .select("username displayName avatarColor")
          .lean()
      : Promise.resolve([]),
    postIds.length
      ? Post.find({ _id: { $in: postIds.map(oid) } }).select(POST_PROJECTION).lean()
      : Promise.resolve([]),
  ]);
  const actorMap = new Map(
    (actors as LeanUser[]).map((a) => [
      a._id.toString(),
      {
        id: a._id.toString(),
        username: a.username,
        displayName: a.displayName,
        avatarColor: a.avatarColor,
      },
    ]),
  );
  const hydrated = await hydratePosts(posts as LeanPost[], userId);
  const postMap = new Map(hydrated.map((p) => [p.id, p]));

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const last = page[page.length - 1];
  const unreadCount = await Notification.countDocuments({ userId: oid(userId), read: false });

  return {
    notifications: page.map((n) => ({
      id: n._id.toString(),
      type: n.type,
      read: n.read,
      createdAt: n.createdAt.toISOString(),
      actor: actorMap.get(n.actorId.toString()) ?? null,
      post: n.postId ? (postMap.get(n.postId.toString()) ?? null) : null,
    })),
    unreadCount,
    nextCursor: hasMore && last ? encodeCursor(last.createdAt, last._id.toString()) : null,
  };
}

export async function markNotificationsRead(
  userId: string,
  input: { id?: string; all?: boolean },
): Promise<{ updated: number }> {
  await connectDB();
  if (input.all) {
    const res = await Notification.updateMany(
      { userId: oid(userId), read: false },
      { read: true },
    );
    return { updated: res.modifiedCount };
  }
  if (!input.id) throw new ApiError("Provide an id or all:true.", 400);
  const notif = await Notification.findOne({ _id: oid(input.id), userId: oid(userId) });
  if (!notif) throw new ApiError("Notification not found.", 404);
  notif.read = true;
  await notif.save();
  return { updated: 1 };
}

/** ★ Weekly insights: most-replied / most-liked posts in a window. */
export async function getInsights(days: number) {
  await connectDB();
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const [mostReplied, mostLiked, totals] = await Promise.all([
    Post.find({ createdAt: { $gte: since }, hidden: false })
      .select(POST_PROJECTION)
      .sort({ replyCount: -1, likeCount: -1 })
      .limit(5)
      .lean(),
    Post.find({ createdAt: { $gte: since }, hidden: false })
      .select(POST_PROJECTION)
      .sort({ likeCount: -1, replyCount: -1 })
      .limit(5)
      .lean(),
    Post.aggregate<{ _id: null; posts: number; likes: number; replies: number }>([
      { $match: { createdAt: { $gte: since }, hidden: false } },
      {
        $group: {
          _id: null,
          posts: { $sum: 1 },
          likes: { $sum: "$likeCount" },
          replies: { $sum: "$replyCount" },
        },
      },
    ]),
  ]);
  return {
    days,
    totals: totals[0] ?? { posts: 0, likes: 0, replies: 0 },
    mostReplied: await hydratePosts(mostReplied as LeanPost[], null),
    mostLiked: await hydratePosts(mostLiked as LeanPost[], null),
  };
}

export async function listDrafts(userId: string) {
  await connectDB();
  const drafts = await Draft.find({ userId: oid(userId) })
    .sort({ createdAt: -1, _id: -1 })
    .limit(50)
    .lean();
  return drafts.map((d) => ({
    id: d._id.toString(),
    content: d.content,
    parentId: d.parentId ? d.parentId.toString() : null,
    quoteOfId: d.quoteOfId ? d.quoteOfId.toString() : null,
    topicSlugs: d.topicSlugs,
    altText: d.altText,
    spoiler: d.spoiler,
    poll: d.poll ? { options: d.poll.options, durationHours: d.poll.durationHours } : null,
    createdAt: d.createdAt?.toISOString() ?? new Date().toISOString(),
  }));
}

export async function createDraft(
  userId: string,
  input: {
    content: string;
    parentId?: string | null;
    quoteOfId?: string | null;
    topicSlugs?: string[];
    altText?: string;
    spoiler?: boolean;
    poll?: { options: string[]; durationHours: number } | null;
  },
) {
  await connectDB();
  const draft = await Draft.create({
    seedKey: makeSeedKey("draft"),
    userId: oid(userId),
    content: input.content,
    parentId: input.parentId ? oid(input.parentId) : null,
    quoteOfId: input.quoteOfId ? oid(input.quoteOfId) : null,
    topicSlugs: input.topicSlugs ?? [],
    altText: input.altText ?? "",
    spoiler: input.spoiler ?? false,
    poll: input.poll ? { options: input.poll.options, durationHours: input.poll.durationHours } : null,
  });
  return {
    id: draft._id.toString(),
    content: draft.content,
    parentId: draft.parentId ? draft.parentId.toString() : null,
    quoteOfId: draft.quoteOfId ? draft.quoteOfId.toString() : null,
    topicSlugs: draft.topicSlugs,
    altText: draft.altText,
    spoiler: draft.spoiler,
    poll: draft.poll ? { options: draft.poll.options, durationHours: draft.poll.durationHours } : null,
    createdAt: draft.createdAt?.toISOString() ?? new Date().toISOString(),
  };
}

export async function publishDraft(userId: string, draftId: string): Promise<HydratedPost> {
  await connectDB();
  const draft = await Draft.findOne({ _id: oid(draftId), userId: oid(userId) });
  if (!draft) throw new ApiError("Draft not found.", 404);
  const post = await createPost(userId, {
    content: draft.content,
    parentId: draft.parentId ? draft.parentId.toString() : null,
    quoteOfId: draft.quoteOfId ? draft.quoteOfId.toString() : null,
    topicSlugs: draft.topicSlugs,
    altText: draft.altText,
    spoiler: draft.spoiler,
    poll: draft.poll ? { options: draft.poll.options, durationHours: draft.poll.durationHours } : null,
  });
  await Draft.deleteOne({ _id: draft._id });
  return post;
}

export async function deleteDraft(userId: string, draftId: string): Promise<void> {
  await connectDB();
  const res = await Draft.deleteOne({ _id: oid(draftId), userId: oid(userId) });
  if (res.deletedCount === 0) throw new ApiError("Draft not found.", 404);
}
