import bcrypt from "bcryptjs";
import { handleError, ok, readJson } from "@/lib/api";
import { requireSession } from "@/lib/auth";
import { connectDB } from "@/lib/db";
import { User } from "@/lib/models";
import { passwordChangeSchema } from "@/lib/schemas";
import { ApiError } from "@/lib/api";

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const body = passwordChangeSchema.parse(await readJson(request));
    await connectDB();
    const user = await User.findById(session.userId).select("+password");
    if (!user) throw new ApiError("User not found.", 404);
    if (!(await bcrypt.compare(body.currentPassword, user.password))) {
      throw new ApiError("Current password is incorrect.", 401);
    }
    user.password = await bcrypt.hash(body.newPassword, 12);
    await user.save();
    return ok({ changed: true });
  } catch (error) {
    return handleError(error);
  }
}
