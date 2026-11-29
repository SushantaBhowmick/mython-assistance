import "server-only";

import { prisma } from "@/lib/prisma/client";

const CACHE_TTL_MS = 30 * 60 * 1000;

async function getCache(cacheKey: string) {
  const row = await prisma.externalContextCache.findUnique({ where: { cacheKey } });
  if (!row || row.expiresAt < new Date()) return null;
  return row.payload;
}

async function setCache(cacheKey: string, category: string, payload: unknown, userId?: string) {
  const expiresAt = new Date(Date.now() + CACHE_TTL_MS);
  await prisma.externalContextCache.upsert({
    where: { cacheKey },
    create: { cacheKey, category, payload: payload as object, expiresAt, userId },
    update: { payload: payload as object, expiresAt },
  });
}

export async function fetchWeather(lat: number, lon: number) {
  const cacheKey = `weather:${lat.toFixed(2)}:${lon.toFixed(2)}`;
  const cached = await getCache(cacheKey);
  if (cached) return cached;

  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,precipitation,weather_code&timezone=auto`;
  const res = await fetch(url, { next: { revalidate: 1800 } });
  if (!res.ok) throw new Error("Weather unavailable");
  const data = await res.json();
  const payload = {
    source: "open-meteo",
    observedAt: new Date().toISOString(),
    temperatureC: data.current?.temperature_2m,
    precipitation: data.current?.precipitation,
    weatherCode: data.current?.weather_code,
  };
  await setCache(cacheKey, "weather", payload);
  return payload;
}

export async function fetchAqi(lat: number, lon: number) {
  const cacheKey = `aqi:${lat.toFixed(2)}:${lon.toFixed(2)}`;
  const cached = await getCache(cacheKey);
  if (cached) return cached;

  const url = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi,pm2_5`;
  const res = await fetch(url, { next: { revalidate: 1800 } });
  if (!res.ok) throw new Error("AQI unavailable");
  const data = await res.json();
  const payload = {
    source: "open-meteo",
    observedAt: new Date().toISOString(),
    usAqi: data.current?.us_aqi,
    pm25: data.current?.pm2_5,
  };
  await setCache(cacheKey, "aqi", payload);
  return payload;
}

const TOPIC_FEEDS: Record<string, string> = {
  technology: "https://hnrss.org/frontpage",
  markets: "https://feeds.finance.yahoo.com/rss/2.0/headline?s=%5EGSPC&region=US&lang=en-US",
  cricket: "https://www.espncricinfo.com/rss/content/story/feeds/0.xml",
  sports: "https://www.theguardian.com/sport/rss",
};

export async function fetchNews(topic: string, limit = 8) {
  const feed = TOPIC_FEEDS[topic] ?? TOPIC_FEEDS.technology;
  const cacheKey = `news:${topic}`;
  const cached = await getCache(cacheKey);
  if (cached) return cached;

  const res = await fetch(feed, { headers: { Accept: "application/rss+xml" } });
  if (!res.ok) throw new Error("News feed unavailable");
  const xml = await res.text();
  const items = parseRssItems(xml, limit);
  const payload = { source: feed, topic, fetchedAt: new Date().toISOString(), items };
  await setCache(cacheKey, "news", payload);
  return payload;
}

function parseRssItems(xml: string, limit: number) {
  const items: Array<{ title: string; link: string | null; pubDate: string | null }> = [];
  const itemRegex = /<item[\s\S]*?<\/item>/gi;
  const chunks = xml.match(itemRegex) ?? [];

  for (const chunk of chunks.slice(0, limit)) {
    const title = chunk.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i)?.[1]?.trim();
    const link = chunk.match(/<link>([\s\S]*?)<\/link>/i)?.[1]?.trim() ?? null;
    const pubDate = chunk.match(/<pubDate>([\s\S]*?)<\/pubDate>/i)?.[1]?.trim() ?? null;
    if (title) items.push({ title, link, pubDate });
  }
  return items;
}

export async function geocodeCity(city: string) {
  const cacheKey = `geo:${city.toLowerCase()}`;
  const cached = await getCache(cacheKey);
  if (cached) return cached as { lat: number; lon: number; name: string };

  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1`;
  const res = await fetch(url);
  const data = await res.json();
  const hit = data.results?.[0];
  if (!hit) throw new Error("City not found");
  const payload = { lat: hit.latitude, lon: hit.longitude, name: hit.name as string };
  await setCache(cacheKey, "geo", payload);
  return payload;
}