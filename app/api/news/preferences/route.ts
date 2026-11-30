import { getUserId } from "@/lib/auth/user";
import { handleRouteError } from "@/lib/api/handle-route-error";
import { jsonError, jsonOk } from "@/lib/api/response";
import { newsCustomTopicSchema, parseNewsCustomTopics } from "@/lib/news/custom";
import { NEWS_TOPIC_CATALOG, DEFAULT_NEWS_TOPICS } from "@/lib/news/topics";
import { newsPreferencesSchema } from "@/lib/news/schemas";
import { prisma, withPrismaRetry } from "@/lib/prisma/client";

function catalogIds() {
  return new Set<string>(NEWS_TOPIC_CATALOG.map((t) => t.id));
}

export async function GET() {
  try {
    const userId = await getUserId();
    const prefs = await prisma.userLifePreferences.findUnique({ where: { userId } });
    const customTopics = parseNewsCustomTopics(prefs?.newsCustomTopics);
    const newsTopics = prefs?.newsTopics?.length ? prefs.newsTopics : DEFAULT_NEWS_TOPICS;

    return jsonOk({
      newsTopics,
      customTopics,
      catalog: NEWS_TOPIC_CATALOG,
    });
  } catch (error) {
    return handleRouteError(error, "[news/preferences/get]");
  }
}

export async function PUT(request: Request) {
  try {
    const userId = await getUserId();
    const parsed = newsPreferencesSchema.safeParse(await request.json());
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message ?? "Invalid preferences", 400);
    }

    const catalog = catalogIds();
    const customTopics = parsed.data.customTopics ?? [];
    for (const row of customTopics) {
      const inner = newsCustomTopicSchema.safeParse(row);
      if (!inner.success) {
        return jsonError(inner.error.issues[0]?.message ?? "Invalid custom topic", 400);
      }
    }

    const customIds = new Set(customTopics.map((t) => t.id));
    const validIds = new Set([...catalog, ...customIds]);
    const newsTopics = parsed.data.newsTopics.filter((t) => validIds.has(t));
    if (newsTopics.length === 0) {
      return jsonError("Pick at least one topic", 400);
    }

    for (const id of newsTopics) {
      if (id.startsWith("custom-") && !customIds.has(id)) {
        return jsonError(`Unknown custom topic: ${id}`, 400);
      }
    }

    const prefs = await withPrismaRetry(() =>
      prisma.userLifePreferences.upsert({
        where: { userId },
        create: {
          userId,
          newsTopics,
          newsCustomTopics: customTopics,
        },
        update: {
          newsTopics,
          newsCustomTopics: customTopics,
        },
      }),
    );

    const savedCustom = parseNewsCustomTopics(prefs.newsCustomTopics);

    return jsonOk({
      newsTopics: prefs.newsTopics,
      customTopics: savedCustom,
      catalog: NEWS_TOPIC_CATALOG,
    });
  } catch (error) {
    return handleRouteError(error, "[news/preferences/put]");
  }
}