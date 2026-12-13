import { handleError, ok } from "@/lib/api";
import { requireSession } from "@/lib/auth";
import { toggleFollow } from "@/lib/services";

type Ctx = { params: Promise<{ username: string }> };

export async function POST(_request: Request, ctx: Ctx) {
  try {
    const { username } = await ctx.params;
    const session = await requireSession();
    const result = await toggleFollow(session.userId, username);
    return ok({ username: username.toLowerCase(), ...result });
  } catch (error) {
    return handleError(error);
  }
}
