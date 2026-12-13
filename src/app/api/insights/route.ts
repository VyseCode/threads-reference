import { handleError, ok } from "@/lib/api";
import { requireSession } from "@/lib/auth";
import { insightsQuerySchema } from "@/lib/schemas";
import { getInsights } from "@/lib/services";

export async function GET(request: Request) {
  try {
    await requireSession();
    const url = new URL(request.url);
    const parsed = insightsQuerySchema.parse({
      days: url.searchParams.get("days") ?? undefined,
    });
    const result = await getInsights(parsed.days);
    return ok(result);
  } catch (error) {
    return handleError(error);
  }
}
