import { model, models, Schema, Types, type Model } from "mongoose";

export type NotificationSettings = {
  likes: boolean;
  replies: boolean;
  follows: boolean;
  mentions: boolean;
  reposts: boolean;
};

export type UserRecord = {
  seedKey: string;
  username: string;
  displayName: string;
  email: string;
  password: string;
  avatarColor: string;
  bio: string;
  link: string;
  isPrivate: boolean;
  hideCounts: boolean;
  followerCount: number;
  followingCount: number;
  postCount: number;
  notifications: NotificationSettings;
  createdAt: Date;
  updatedAt: Date;
};

/** A live poll attached to a post. `voteCounts[i]` tracks votes for `options[i]`. */
export type PollRecord = {
  options: string[];
  voteCounts: number[];
  endsAt: Date;
  totalVotes: number;
};

/** A poll held in a draft: the clock starts at publish time, not draft time. */
export type DraftPollRecord = {
  options: string[];
  durationHours: number;
};

export type PostRecord = {
  seedKey: string;
  authorId: Types.ObjectId;
  content: string;
  parentId: Types.ObjectId | null;
  rootId: Types.ObjectId | null;
  quoteOfId: Types.ObjectId | null;
  depth: number;
  topicSlugs: string[];
  altText: string;
  spoiler: boolean;
  poll: PollRecord | null;
  hidden: boolean;
  likeCount: number;
  replyCount: number;
  repostCount: number;
  quoteCount: number;
  viewCount: number;
  createdAt: Date;
  updatedAt: Date;
};

export type LikeRecord = {
  seedKey: string;
  userId: Types.ObjectId;
  postId: Types.ObjectId;
};

export type RepostRecord = {
  seedKey: string;
  userId: Types.ObjectId;
  postId: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export type FollowRecord = {
  seedKey: string;
  followerId: Types.ObjectId;
  followingId: Types.ObjectId;
};

export type NotificationRecord = {
  seedKey: string;
  userId: Types.ObjectId;
  actorId: Types.ObjectId;
  type: "like" | "reply" | "follow" | "mention" | "repost" | "quote";
  postId: Types.ObjectId | null;
  read: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type TopicRecord = {
  seedKey: string;
  slug: string;
  name: string;
  description: string;
  postCount: number;
};

export type TopicPostRecord = {
  seedKey: string;
  topicSlug: string;
  postId: Types.ObjectId;
  position: number;
};

export type PollVoteRecord = {
  seedKey: string;
  userId: Types.ObjectId;
  postId: Types.ObjectId;
  optionIndex: number;
  createdAt: Date;
  updatedAt: Date;
};

export type DraftRecord = {
  seedKey: string;
  userId: Types.ObjectId;
  content: string;
  parentId: Types.ObjectId | null;
  quoteOfId: Types.ObjectId | null;
  topicSlugs: string[];
  altText: string;
  spoiler: boolean;
  poll: DraftPollRecord | null;
  createdAt: Date;
  updatedAt: Date;
};

const commonOptions = { timestamps: true, versionKey: false as const };

const notificationSettingsSchema = new Schema<NotificationSettings>(
  {
    likes: { type: Boolean, default: true },
    replies: { type: Boolean, default: true },
    follows: { type: Boolean, default: true },
    mentions: { type: Boolean, default: true },
    reposts: { type: Boolean, default: true },
  },
  { _id: false },
);

const UserSchema = new Schema<UserRecord>(
  {
    seedKey: { type: String, required: true, unique: true, index: true },
    username: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 30,
    },
    displayName: { type: String, required: true, trim: true, maxlength: 50 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    avatarColor: { type: String, default: "#78716c" },
    bio: { type: String, default: "", maxlength: 160 },
    link: { type: String, default: "", maxlength: 120 },
    isPrivate: { type: Boolean, default: false },
    hideCounts: { type: Boolean, default: false },
    followerCount: { type: Number, default: 0, min: 0 },
    followingCount: { type: Number, default: 0, min: 0 },
    postCount: { type: Number, default: 0, min: 0 },
    notifications: { type: notificationSettingsSchema, default: () => ({}) },
  },
  commonOptions,
);
UserSchema.index({ displayName: 1 });

const pollSchema = new Schema<PollRecord>(
  {
    options: {
      type: [String],
      required: true,
      validate: {
        validator: (v: string[]) => v.length >= 2 && v.length <= 4,
        message: "A poll needs 2 to 4 options.",
      },
    },
    voteCounts: { type: [Number], default: [] },
    endsAt: { type: Date, required: true },
    totalVotes: { type: Number, default: 0, min: 0 },
  },
  { _id: false },
);

const draftPollSchema = new Schema<DraftPollRecord>(
  {
    options: {
      type: [String],
      required: true,
      validate: {
        validator: (v: string[]) => v.length >= 2 && v.length <= 4,
        message: "A poll needs 2 to 4 options.",
      },
    },
    durationHours: { type: Number, required: true, min: 1 },
  },
  { _id: false },
);

const PostSchema = new Schema<PostRecord>(
  {
    seedKey: { type: String, required: true, unique: true, index: true },
    authorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    content: { type: String, required: true, trim: true, maxlength: 500 },
    parentId: { type: Schema.Types.ObjectId, ref: "Post", default: null, index: true },
    rootId: { type: Schema.Types.ObjectId, ref: "Post", default: null, index: true },
    quoteOfId: { type: Schema.Types.ObjectId, ref: "Post", default: null, index: true },
    depth: { type: Number, default: 0, min: 0, max: 20 },
    topicSlugs: { type: [String], default: [] },
    altText: { type: String, default: "", maxlength: 200 },
    spoiler: { type: Boolean, default: false },
    poll: { type: pollSchema, default: null },
    hidden: { type: Boolean, default: false },
    likeCount: { type: Number, default: 0, min: 0 },
    replyCount: { type: Number, default: 0, min: 0 },
    repostCount: { type: Number, default: 0, min: 0 },
    quoteCount: { type: Number, default: 0, min: 0 },
    viewCount: { type: Number, default: 0, min: 0 },
  },
  commonOptions,
);
PostSchema.index({ createdAt: -1, _id: -1 });
PostSchema.index({ authorId: 1, createdAt: -1, _id: -1 });
PostSchema.index({ parentId: 1, createdAt: 1, _id: 1 });
PostSchema.index({ rootId: 1, createdAt: 1, _id: 1 });
PostSchema.index({ topicSlugs: 1, createdAt: -1, _id: -1 });
PostSchema.index({ content: "text" });

const LikeSchema = new Schema<LikeRecord>(
  {
    seedKey: { type: String, required: true, unique: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    postId: { type: Schema.Types.ObjectId, ref: "Post", required: true, index: true },
  },
  commonOptions,
);
LikeSchema.index({ userId: 1, postId: 1 }, { unique: true });

const RepostSchema = new Schema<RepostRecord>(
  {
    seedKey: { type: String, required: true, unique: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    postId: { type: Schema.Types.ObjectId, ref: "Post", required: true, index: true },
  },
  commonOptions,
);
RepostSchema.index({ userId: 1, postId: 1 }, { unique: true });
RepostSchema.index({ userId: 1, createdAt: -1, _id: -1 });

const FollowSchema = new Schema<FollowRecord>(
  {
    seedKey: { type: String, required: true, unique: true, index: true },
    followerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    followingId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  },
  commonOptions,
);
FollowSchema.index({ followerId: 1, followingId: 1 }, { unique: true });
FollowSchema.index({ followingId: 1, createdAt: -1, _id: -1 });
FollowSchema.index({ followerId: 1, createdAt: -1, _id: -1 });

const NotificationSchema = new Schema<NotificationRecord>(
  {
    seedKey: { type: String, required: true, unique: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    actorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    type: {
      type: String,
      enum: ["like", "reply", "follow", "mention", "repost", "quote"],
      required: true,
    },
    postId: { type: Schema.Types.ObjectId, ref: "Post", default: null, index: true },
    read: { type: Boolean, default: false },
  },
  commonOptions,
);
NotificationSchema.index({ userId: 1, read: 1, createdAt: -1, _id: -1 });

const TopicSchema = new Schema<TopicRecord>(
  {
    seedKey: { type: String, required: true, unique: true, index: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    description: { type: String, default: "", maxlength: 300 },
    postCount: { type: Number, default: 0, min: 0 },
  },
  commonOptions,
);

const TopicPostSchema = new Schema<TopicPostRecord>(
  {
    seedKey: { type: String, required: true, unique: true, index: true },
    topicSlug: { type: String, required: true, index: true },
    postId: { type: Schema.Types.ObjectId, ref: "Post", required: true, index: true },
    position: { type: Number, required: true, min: 0 },
  },
  commonOptions,
);
TopicPostSchema.index({ topicSlug: 1, position: 1 }, { unique: true });

const PollVoteSchema = new Schema<PollVoteRecord>(
  {
    seedKey: { type: String, required: true, unique: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    postId: { type: Schema.Types.ObjectId, ref: "Post", required: true, index: true },
    optionIndex: { type: Number, required: true, min: 0, max: 3 },
  },
  commonOptions,
);
PollVoteSchema.index({ userId: 1, postId: 1 }, { unique: true });
PollVoteSchema.index({ postId: 1, optionIndex: 1 });

const DraftSchema = new Schema<DraftRecord>(
  {
    seedKey: { type: String, required: true, unique: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    content: { type: String, required: true, trim: true, maxlength: 500 },
    parentId: { type: Schema.Types.ObjectId, ref: "Post", default: null },
    quoteOfId: { type: Schema.Types.ObjectId, ref: "Post", default: null },
    topicSlugs: { type: [String], default: [] },
    altText: { type: String, default: "", maxlength: 200 },
    spoiler: { type: Boolean, default: false },
    poll: { type: draftPollSchema, default: null },
  },
  commonOptions,
);
DraftSchema.index({ userId: 1, createdAt: -1, _id: -1 });

export const User: Model<UserRecord> =
  (models.User as Model<UserRecord>) ?? model<UserRecord>("User", UserSchema);
export const Post: Model<PostRecord> =
  (models.Post as Model<PostRecord>) ?? model<PostRecord>("Post", PostSchema);
export const Like: Model<LikeRecord> =
  (models.Like as Model<LikeRecord>) ?? model<LikeRecord>("Like", LikeSchema);
export const Repost: Model<RepostRecord> =
  (models.Repost as Model<RepostRecord>) ?? model<RepostRecord>("Repost", RepostSchema);
export const Follow: Model<FollowRecord> =
  (models.Follow as Model<FollowRecord>) ?? model<FollowRecord>("Follow", FollowSchema);
export const Notification: Model<NotificationRecord> =
  (models.Notification as Model<NotificationRecord>) ??
  model<NotificationRecord>("Notification", NotificationSchema);
export const Topic: Model<TopicRecord> =
  (models.Topic as Model<TopicRecord>) ?? model<TopicRecord>("Topic", TopicSchema);
export const TopicPost: Model<TopicPostRecord> =
  (models.TopicPost as Model<TopicPostRecord>) ??
  model<TopicPostRecord>("TopicPost", TopicPostSchema);
export const Draft: Model<DraftRecord> =
  (models.Draft as Model<DraftRecord>) ?? model<DraftRecord>("Draft", DraftSchema);
export const PollVote: Model<PollVoteRecord> =
  (models.PollVote as Model<PollVoteRecord>) ??
  model<PollVoteRecord>("PollVote", PollVoteSchema);
