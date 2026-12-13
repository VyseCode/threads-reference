import { Types } from "mongoose";
import { getSession } from "@/lib/auth";
import { handleError, ok } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models";
import { publicUser } from "@/lib/serialize";

export async function GET() {
  try {
    const session = await getSession();
    if (!session || !Types.ObjectId.isValid(session.userId)) {
      return ok({ user: null });
    }
    await connectDB();
    const user = await User.findById(session.userId).lean();
    if (!user) return ok({ user: null });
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
