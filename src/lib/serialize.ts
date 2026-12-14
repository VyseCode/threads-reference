import { Types } from "mongoose";
import type { PostRecord, UserRecord } from "@/lib/models";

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
  bookmarkedByMe: boolean;
  isMine: boolean;
  quote: HydratedPost | null;
  deleted?: boolean;
};

type LeanPost = PostRecord & { _id: Types.ObjectId; createdAt: Date };

export function hydratePost(
  post: LeanPost,
  authors: Map<string, UserRecord & { _id: Types.ObjectId }>,
  likedIds: Set<string>,
  repostedIds: Set<string>,
  viewerId: string | null,
  quote: HydratedPost | null = null,
  bookmarkedIds: Set<string> = new Set(),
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
    bookmarkedByMe: bookmarkedIds.has(post._id.toString()),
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
    bookmarkedByMe: false,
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
