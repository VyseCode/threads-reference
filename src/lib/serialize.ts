import { Types } from "mongoose";
import type { PollRecord, PostRecord, UserRecord } from "@/lib/models";

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function oid(value: string): Types.ObjectId {
  return new Types.ObjectId(value);
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export type PublicUser = {
  id: string;
  username: string;
  displayName: string;
  avatarColor: string;
  bio: string;
  link: string;
  isPrivate: boolean;
  followerCount: number;
  followingCount: number;
  postCount: number;
};

/** Full self payload (login/register/me/settings): public fields + email + prefs. */
export function selfUser(user: UserRecord & { _id: Types.ObjectId }) {
  return {
    ...publicUser(user),
    email: user.email,
    hideCounts: user.hideCounts,
    notifications: user.notifications,
  };
}

export function publicUser(user: UserRecord & { _id: Types.ObjectId }): PublicUser {
  return {
    id: user._id.toString(),
    username: user.username,
    displayName: user.displayName,
    avatarColor: user.avatarColor,
    bio: user.bio,
    link: user.link,
    isPrivate: user.isPrivate,
    followerCount: user.followerCount,
    followingCount: user.followingCount,
    postCount: user.postCount,
  };
}

export type PublicAuthor = {
  id: string;
  username: string;
  displayName: string;
  avatarColor: string;
};

export function publicAuthor(user: UserRecord & { _id: Types.ObjectId }): PublicAuthor {
  return {
    id: user._id.toString(),
    username: user.username,
    displayName: user.displayName,
    avatarColor: user.avatarColor,
  };
}

export type HydratedPoll = {
  options: string[];
  voteCounts: number[];
  totalVotes: number;
  endsAt: string;
  expired: boolean;
  /** Percentages per option (sum to 100 when totalVotes > 0); null until results are visible. */
  percentages: number[] | null;
  /** The viewer's chosen option index, or null when they have not voted. */
  myVote: number | null;
  /** True once results may be shown: viewer voted, poll expired, or viewer is the author. */
  showResults: boolean;
};

export type HydratedPost = {
  id: string;
  content: string;
  parentId: string | null;
  rootId: string | null;
  quoteOfId: string | null;
  depth: number;
  topicSlugs: string[];
  altText: string;
  spoiler: boolean;
  poll: HydratedPoll | null;
  hidden: boolean;
  likeCount: number;
  replyCount: number;
  repostCount: number;
  quoteCount: number;
  viewCount: number;
  createdAt: string;
  author: PublicAuthor | null;
  likedByMe: boolean;
  repostedByMe: boolean;
  isMine: boolean;
  quote: HydratedPost | null;
  deleted?: boolean;
};

type LeanPost = PostRecord & { _id: Types.ObjectId; createdAt: Date };

/**
 * Integer percentages that always sum to 100 (largest-remainder rounding).
 * Returns zeros when there are no votes so JSON never carries NaN/Infinity.
 */
export function pollPercentages(voteCounts: number[], totalVotes: number): number[] {
  if (totalVotes <= 0 || voteCounts.length === 0) return voteCounts.map(() => 0);
  const raw = voteCounts.map((c) => (c / totalVotes) * 100);
  const floors = raw.map((r) => Math.floor(r));
  let remainder = 100 - floors.reduce((a, b) => a + b, 0);
  const order = raw
    .map((r, i) => ({ i, frac: r - Math.floor(r) }))
    .sort((a, b) => b.frac - a.frac);
  for (const entry of order) {
    if (remainder <= 0) break;
    floors[entry.i] += 1;
    remainder -= 1;
  }
  return floors;
}

export function hydratePoll(
  poll: PollRecord,
  myVote: number | null,
  isAuthor: boolean,
  now: Date = new Date(),
): HydratedPoll {
  const endsAt = poll.endsAt instanceof Date ? poll.endsAt : new Date(poll.endsAt);
  const expired = endsAt.getTime() <= now.getTime();
  const showResults = expired || myVote !== null || isAuthor;
  return {
    options: poll.options,
    voteCounts: poll.voteCounts,
    totalVotes: poll.totalVotes,
    endsAt: endsAt.toISOString(),
    expired,
    percentages: showResults ? pollPercentages(poll.voteCounts, poll.totalVotes) : null,
    myVote,
    showResults,
  };
}

export function hydratePost(
  post: LeanPost,
  authors: Map<string, UserRecord & { _id: Types.ObjectId }>,
  likedIds: Set<string>,
  repostedIds: Set<string>,
  viewerId: string | null,
  quote: HydratedPost | null = null,
  pollVotes: Map<string, number> = new Map(),
): HydratedPost {
  const author = post.authorId ? (authors.get(post.authorId.toString()) ?? null) : null;
  return {
    id: post._id.toString(),
    content: post.content,
    parentId: post.parentId ? post.parentId.toString() : null,
    rootId: post.rootId ? post.rootId.toString() : null,
    quoteOfId: post.quoteOfId ? post.quoteOfId.toString() : null,
    depth: post.depth,
    topicSlugs: post.topicSlugs,
    altText: post.altText,
    spoiler: post.spoiler,
    poll: post.poll
      ? hydratePoll(
          post.poll,
          pollVotes.get(post._id.toString()) ?? null,
          viewerId !== null && post.authorId?.toString() === viewerId,
        )
      : null,
    hidden: post.hidden,
    likeCount: post.likeCount,
    replyCount: post.replyCount,
    repostCount: post.repostCount,
    quoteCount: post.quoteCount,
    viewCount: post.viewCount,
    createdAt: post.createdAt.toISOString(),
    author: author ? publicAuthor(author) : null,
    likedByMe: likedIds.has(post._id.toString()),
    repostedByMe: repostedIds.has(post._id.toString()),
    isMine: viewerId !== null && post.authorId?.toString() === viewerId,
    quote,
  };
}

export function deletedPlaceholder(id: string): HydratedPost {
  return {
    id,
    content: "",
    parentId: null,
    rootId: null,
    quoteOfId: null,
    depth: 0,
    topicSlugs: [],
    altText: "",
    spoiler: false,
    poll: null,
    hidden: false,
    likeCount: 0,
    replyCount: 0,
    repostCount: 0,
    quoteCount: 0,
    viewCount: 0,
    createdAt: new Date(0).toISOString(),
    author: null,
    likedByMe: false,
    repostedByMe: false,
    isMine: false,
    quote: null,
    deleted: true,
  };
}

/** Extract @mentions and #topics from post text. */
export function parseMentions(content: string): string[] {
  const found = content.match(/@([a-z0-9_.]{2,30})/gi) ?? [];
  return [...new Set(found.map((m) => m.slice(1).toLowerCase()))];
}

export function parseTopics(content: string): string[] {
  const found = content.match(/#([a-z0-9_]{2,40})/gi) ?? [];
  return [...new Set(found.map((m) => m.slice(1).toLowerCase()))];
}
