import { handleError, ok, readJson } from "@/lib/api";
import { requireSession } from "@/lib/auth";
import { notificationReadSchema } from "@/lib/schemas";
import { markNotificationsRead } from "@/lib/services";

export async function POST(request: Request) {
  try {
    const session = await requireSession();
    const body = notificationReadSchema.parse(await readJson(request));
    const result = await markNotificationsRead(session.userId, body);
    return ok(result);
  } catch (error) {
    return handleError(error);
  }
}
