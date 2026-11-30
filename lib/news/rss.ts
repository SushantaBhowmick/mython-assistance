import "server-only";

import { feedUrlForTopic } from "@/lib/news/topics";
import { getCache, setCache } from "@/lib/news/cache";

const RSS_MAX_ITEMS = 50;

export type NewsItem = {
  title: string;
  link: string | null;
  pubDate: string | null;
  imageUrl: string | null;
  topic: string;
};

function decodeXmlEntities(value: string) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function extractImageUrl(chunk: string) {
  const patterns = [
    /<media:content[^>]*\burl=["']([^"']+)["']/i,
    /<media:thumbnail[^>]*\burl=["']([^"']+)["']/i,
    /<enclosure[^>]*\burl=["']([^"']+)["'][^>]*\btype=["']image/i,
    /<enclosure[^>]*\btype=["']image[^"']*["'][^>]*\burl=["']([^"']+)["']/i,
  ];
  for (const pattern of patterns) {
    const hit = chunk.match(pattern)?.[1];
    if (hit) return decodeXmlEntities(hit.trim());
  }

  const content =
    chunk.match(/<content:encoded>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/content:encoded>/i)?.[1] ??
    chunk.match(/<description>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/description>/i)?.[1];

  if (content) {
    const img = content.match(/<img[^>]+src=["']([^"']+)["']/i)?.[1];
    if (img) return decodeXmlEntities(img.trim());
  }

  return null;
}

function parseRssItems(xml: string, limit: number) {
  const items: Array<{
    title: string;
    link: string | null;
    pubDate: string | null;
    imageUrl: string | null;
  }> = [];
  const itemRegex = /<item[\s\S]*?<\/item>/gi;
  const chunks = xml.match(itemRegex) ?? [];

  for (const chunk of chunks.slice(0, limit)) {
    const title = chunk.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i)?.[1]?.trim();
    const link = chunk.match(/<link>([\s\S]*?)<\/link>/i)?.[1]?.trim() ?? null;
    const pubDate = chunk.match(/<pubDate>([\s\S]*?)<\/pubDate>/i)?.[1]?.trim() ?? null;
    const imageUrl = extractImageUrl(chunk);
    if (title) {
      items.push({
        title: decodeXmlEntities(title),
        link: link ? decodeXmlEntities(link) : null,
        pubDate,
        imageUrl,
      });
    }
  }
  return items;
}

export async function fetchTopicRssItems(
  topic: string,
  options?: { feedUrl?: string | null; max?: number },
) {
  const max = options?.max ?? RSS_MAX_ITEMS;
  const feed =
    options?.feedUrl?.trim() ||
    feedUrlForTopic(topic) ||
    "https://hnrss.org/frontpage";
  const cacheKey = `news:v2:${topic}:${Buffer.from(feed).toString("base64url").slice(0, 32)}`;
  const cached = await getCache(cacheKey);
  if (cached && Array.isArray(cached)) {
    return cached as Array<{
      title: string;
      link: string | null;
      pubDate: string | null;
      imageUrl: string | null;
    }>;
  }

  const res = await fetch(feed, {
    headers: { Accept: "application/rss+xml, application/xml, text/xml" },
    next: { revalidate: 900 },
  });
  if (!res.ok) throw new Error(`News feed unavailable for ${topic}`);
  const xml = await res.text();
  const items = parseRssItems(xml, max);
  await setCache(cacheKey, "news", items);
  return items;
}