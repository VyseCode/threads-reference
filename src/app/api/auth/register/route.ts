import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models";
import { ApiError, handleError, ok, readJson } from "@/lib/api";
import { SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/auth";
import { registerSchema } from "@/lib/schemas";
import { publicUser } from "@/lib/serialize";
import { makeSeedKey } from "@/lib/services";

export async function POST(request: Request) {
  try {
    const body = registerSchema.parse(await readJson(request));
    await connectDB();

    const existing = await User.findOne({
      $or: [{ email: body.email }, { username: body.username }],
    }).lean();
    if (existing) {
      throw new ApiError(
        existing.email === body.email
          ? "An account with that email already exists."
          : "That username is taken.",
        409,
      );
    }

    const passwordHash = await bcrypt.hash(body.password, 12);
    const user = await User.create({
      seedKey: makeSeedKey("user"),
      username: body.username,
      displayName: body.displayName ?? body.username,
      email: body.email,
      password: passwordHash,
      avatarColor: "#78716c",
      bio: "",
      link: "",
      isPrivate: false,
      hideCounts: false,
      followerCount: 0,
      followingCount: 0,
      postCount: 0,
      notifications: { likes: true, replies: true, follows: true, mentions: true, reposts: true },
    });

    const token = await signSession({ userId: user._id.toString(), email: user.email });
    const cookieStore = await cookies();
    cookieStore.set(SESSION_COOKIE, token, sessionCookieOptions());

    return ok({ user: publicUser(user) }, 201);
  } catch (error) {
    return handleError(error);
  }
}
