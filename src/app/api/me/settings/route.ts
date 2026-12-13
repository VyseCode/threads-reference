import { handleError, ok, readJson } from "@/lib/api";
import { requireSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models";
import { settingsUpdateSchema } from "@/lib/schemas";
import { publicUser } from "@/lib/serialize";

export async function PATCH(request: Request) {
  try {
    const session = await requireSession();
    const body = settingsUpdateSchema.parse(await readJson(request));
    await connectDB();
    const user = await User.findById(session.userId);
    if (!user) return ok({ user: null });
    if (body.isPrivate !== undefined) user.isPrivate = body.isPrivate;
    if (body.hideCounts !== undefined) user.hideCounts = body.hideCounts;
    const n = user.notifications;
    if (body.notifyLikes !== undefined) n.likes = body.notifyLikes;
    if (body.notifyReplies !== undefined) n.replies = body.notifyReplies;
    if (body.notifyFollows !== undefined) n.follows = body.notifyFollows;
    if (body.notifyMentions !== undefined) n.mentions = body.notifyMentions;
    if (body.notifyReposts !== undefined) n.reposts = body.notifyReposts;
    user.notifications = n;
    await user.save();
    return ok({
      user: {
        ...publicUser(user),
        email: user.email,
        hideCounts: user.hideCounts,
        notifications: user.notifications,
      },
    });
  } catch (error) {
    return handleError(error);
  }
}
