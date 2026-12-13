import { z } from "zod";

export const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Choose a valid record.");

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2, "Username must be at least 2 characters")
  .max(30, "Username must be at most 30 characters")
  .regex(/^[a-z0-9_.]+$/, "Usernames may only contain letters, numbers, underscores, and periods");

export const registerSchema = z
  .object({
    username: usernameSchema,
    displayName: z.string().trim().min(1).max(50).optional(),
    email: z.string().trim().toLowerCase().email("Enter a valid email"),
    password: z.string().min(8, "Password must be at least 8 characters").max(100),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().trim().toLowerCase().email("Enter a valid email"),
    password: z.string().min(1, "Enter your password"),
  })
  .strict();

export const profileUpdateSchema = z
  .object({
    displayName: z.string().trim().min(1).max(50).optional(),
    bio: z.string().trim().max(160).optional(),
    link: z.string().trim().max(120).optional(),
    avatarColor: z
      .string()
      .regex(/^#[0-9a-fA-F]{6}$/, "Pick a valid color")
      .optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Change at least one field.");

export const settingsUpdateSchema = z
  .object({
    isPrivate: z.boolean().optional(),
    hideCounts: z.boolean().optional(),
    notifyLikes: z.boolean().optional(),
    notifyReplies: z.boolean().optional(),
    notifyFollows: z.boolean().optional(),
    notifyMentions: z.boolean().optional(),
    notifyReposts: z.boolean().optional(),
  })
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Change at least one field.");

export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password"),
    newPassword: z.string().min(8, "New password must be at least 8 characters").max(100),
  })
  .strict();

export const postCreateSchema = z
  .object({
    content: z.string().trim().min(1, "Post cannot be empty").max(500, "Posts are limited to 500 characters"),
    parentId: objectId.nullable().optional(),
    quoteOfId: objectId.nullable().optional(),
    topicSlugs: z.array(z.string().trim().toLowerCase().max(40)).max(5).optional(),
    altText: z.string().trim().max(200).optional(),
    spoiler: z.boolean().optional(),
  })
  .strict();

export const draftCreateSchema = z
  .object({
    content: z.string().trim().min(1, "Draft cannot be empty").max(500),
    parentId: objectId.nullable().optional(),
    quoteOfId: objectId.nullable().optional(),
    topicSlugs: z.array(z.string().trim().toLowerCase().max(40)).max(5).optional(),
    altText: z.string().trim().max(200).optional(),
    spoiler: z.boolean().optional(),
  })
  .strict();

export const quoteCreateSchema = z
  .object({
    content: z.string().trim().min(1, "Quote cannot be empty").max(500),
    altText: z.string().trim().max(200).optional(),
    spoiler: z.boolean().optional(),
  })
  .strict();

export const notificationReadSchema = z
  .object({
    id: objectId.optional(),
    all: z.boolean().optional(),
  })
  .strict()
  .refine((v) => v.id !== undefined || v.all === true, "Provide an id or all:true.");

export const feedQuerySchema = z
  .object({
    tab: z.enum(["foryou", "following"]).default("foryou"),
    cursor: z.string().max(500).optional(),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

export const searchQuerySchema = z
  .object({
    q: z.string().trim().min(2, "Search needs at least 2 characters").max(100),
    type: z.enum(["people", "posts", "topics"]).default("posts"),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();

export const insightsQuerySchema = z
  .object({
    days: z.coerce.number().int().min(1).max(30).default(7),
  })
  .strict();
