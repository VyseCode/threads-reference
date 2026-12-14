export type Author = {
  id: string;
  username: string;
  displayName: string;
  avatarColor: string;
};

export type Poll = {
  options: string[];
  voteCounts: number[];
  totalVotes: number;
  endsAt: string;
  expired: boolean;
  percentages: number[] | null;
  myVote: number | null;
  showResults: boolean;
};

export type Post = {
  id: string;
  content: string;
  parentId: string | null;
  rootId: string | null;
  quoteOfId: string | null;
  depth: number;
  topicSlugs: string[];
  altText: string;
  spoiler: boolean;
  poll: Poll | null;
  hidden: boolean;
  likeCount: number;
  replyCount: number;
  repostCount: number;
  quoteCount: number;
  viewCount: number;
  createdAt: string;
  author: Author | null;
  likedByMe: boolean;
  repostedByMe: boolean;
  isMine: boolean;
  quote: Post | null;
  deleted?: boolean;
};

export type User = {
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
  following?: boolean;
  canViewPosts?: boolean;
};

export type MeUser = User & {
  email: string;
  hideCounts: boolean;
  notifications: {
    likes: boolean;
    replies: boolean;
    follows: boolean;
    mentions: boolean;
    reposts: boolean;
  };
};

export type Topic = {
  slug: string;
  name: string;
  description: string;
  postCount: number;
};

export type Draft = {
  id: string;
  content: string;
  parentId: string | null;
  quoteOfId: string | null;
  topicSlugs: string[];
  altText: string;
  spoiler: boolean;
  poll: { options: string[]; durationHours: number } | null;
  createdAt: string;
};

export type AppNotification = {
  id: string;
  type: string;
  read: boolean;
  createdAt: string;
  actor: Author | null;
  post: Post | null;
};

export type View =
  | { kind: "home" }
  | { kind: "search" }
  | { kind: "activity" }
  | { kind: "profile"; username: string }
  | { kind: "post"; id: string }
  | { kind: "topic"; slug: string }
  | { kind: "drafts" }
  | { kind: "insights" }
  | { kind: "settings" };
