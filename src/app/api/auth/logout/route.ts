import { cookies } from "next/headers";
import { handleError, ok } from "@/lib/api";
import { SESSION_COOKIE } from "@/lib/auth";

export async function POST() {
  try {
    const cookieStore = await cookies();
    cookieStore.delete(SESSION_COOKIE);
    return ok({ loggedOut: true });
  } catch (error) {
    return handleError(error);
  }
}
