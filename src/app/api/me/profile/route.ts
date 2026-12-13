import { handleError, ok, readJson } from "@/lib/api";
import { requireSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models";
import { profileUpdateSchema } from "@/lib/schemas";
import { publicUser } from "@/lib/serialize";

export async function PATCH(request: Request) {
  try {
    const session = await requireSession();
    const body = profileUpdateSchema.parse(await readJson(request));
    await connectDB();
    const user = await User.findById(session.userId);
    if (!user) return ok({ user: null });
    if (body.displayName !== undefined) user.displayName = body.displayName;
    if (body.bio !== undefined) user.bio = body.bio;
    if (body.link !== undefined) user.link = body.link;
    if (body.avatarColor !== undefined) user.avatarColor = body.avatarColor;
    await user.save();
    return ok({ user: publicUser(user) });
  } catch (error) {
    return handleError(error);
  }
}
