import { handleError, ok } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { Topic } from "@/lib/models";

export async function GET() {
  try {
    await connectDB();
    const topics = await Topic.find({})
      .select("slug name description postCount")
      .sort({ postCount: -1, slug: 1 })
      .limit(50)
      .lean();
    return ok({ topics });
  } catch (error) {
    return handleError(error);
  }
}
