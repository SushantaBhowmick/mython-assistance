import { getUserId } from "@/lib/auth/user";
import { handleRouteError } from "@/lib/api/handle-route-error";
import { jsonError, jsonOk } from "@/lib/api/response";
import { loadNewsPage } from "@/lib/news/feed";
import { newsFeedQuerySchema } from "@/lib/news/schemas";

export async function GET(request: Request) {
  try {
    const userId = await getUserId();
    const { searchParams } = new URL(request.url);
    const parsed = newsFeedQuerySchema.safeParse({
      topic: searchParams.get("topic") ?? undefined,
      page: searchParams.get("page") ?? undefined,
      pageSize: searchParams.get("pageSize") ?? undefined,
    });

    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message ?? "Invalid query", 400);
    }

    const feed = await loadNewsPage({
      userId,
      topic: parsed.data.topic ?? "all",
      page: parsed.data.page ?? 1,
      pageSize: parsed.data.pageSize ?? 10,
    });

    return jsonOk(feed);
  } catch (error) {
    return handleRouteError(error, "[news/get]");
  }
}