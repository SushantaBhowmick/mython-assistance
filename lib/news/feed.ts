import "server-only";

import { customTopicsById, parseNewsCustomTopics, type NewsCustomTopic } from "@/lib/news/custom";
import { DEFAULT_NEWS_TOPICS, NEWS_TOPIC_CATALOG, labelForNewsTopic } from "@/lib/news/topics";
import { fetchTopicRssItems, type NewsItem } from "@/lib/news/rss";
import { prisma } from "@/lib/prisma/client";

function sortByDate(items: NewsItem[]) {
  return [...items].sort((a, b) => {
    const ta = a.pubDate ? Date.parse(a.pubDate) : 0;
    const tb = b.pubDate ? Date.parse(b.pubDate) : 0;
    return tb - ta;
  });
}

export async function getUserNewsPreferences(userId: string) {
  const prefs = await prisma.userLifePreferences.findUnique({ where: { userId } });
  const customTopics = parseNewsCustomTopics(prefs?.newsCustomTopics);
  const topics = prefs?.newsTopics?.length ? prefs.newsTopics : [...DEFAULT_NEWS_TOPICS];
  return {
    topics: topics.filter(Boolean),
    customTopics,
  };
}

export async function getUserNewsTopics(userId: string) {
  const { topics } = await getUserNewsPreferences(userId);
  return topics;
}

function topicLabels(customTopics: NewsCustomTopic[]) {
  const labels: Record<string, string> = {};
  for (const row of NEWS_TOPIC_CATALOG) {
    labels[row.id] = row.label;
  }
  for (const row of customTopics) {
    labels[row.id] = row.label;
  }
  return labels;
}

export async function loadNewsPage(options: {
  userId: string;
  topic?: string;
  page?: number;
  pageSize?: number;
}) {
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(20, Math.max(1, options.pageSize ?? 10));
  const { topics: selectedTopics, customTopics } = await getUserNewsPreferences(options.userId);
  const customs = customTopicsById(customTopics);
  const labels = topicLabels(customTopics);

  if (selectedTopics.length === 0) {
    return {
      items: [] as NewsItem[],
      page,
      pageSize,
      hasMore: false,
      topics: [] as string[],
      topicLabels: labels,
      activeTopic: "all" as const,
    };
  }

  const filter = options.topic?.trim() || "all";
  const topicsToLoad =
    filter === "all"
      ? selectedTopics
      : selectedTopics.includes(filter)
        ? [filter]
        : customs.has(filter)
          ? [filter]
          : [];

  if (topicsToLoad.length === 0) {
    return {
      items: [] as NewsItem[],
      page,
      pageSize,
      hasMore: false,
      topics: selectedTopics,
      topicLabels: labels,
      activeTopic: filter,
    };
  }

  const batches = await Promise.all(
    topicsToLoad.map(async (topic) => {
      try {
        const custom = customs.get(topic);
        const rows = await fetchTopicRssItems(topic, {
          feedUrl: custom?.feedUrl ?? null,
        });
        return rows.map((row) => ({ ...row, topic }));
      } catch {
        return [] as NewsItem[];
      }
    }),
  );

  const merged = sortByDate(batches.flat());
  const start = (page - 1) * pageSize;
  const items = merged.slice(start, start + pageSize);

  return {
    items,
    page,
    pageSize,
    hasMore: start + pageSize < merged.length,
    topics: selectedTopics,
    topicLabels: labels,
    activeTopic: filter,
  };
}

export { labelForNewsTopic };