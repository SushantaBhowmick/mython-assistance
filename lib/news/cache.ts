import "server-only";

import { prisma } from "@/lib/prisma/client";

const CACHE_TTL_MS = 30 * 60 * 1000;

export async function getCache(cacheKey: string) {
  const row = await prisma.externalContextCache.findUnique({ where: { cacheKey } });
  if (!row || row.expiresAt < new Date()) return null;
  return row.payload;
}

export async function setCache(cacheKey: string, category: string, payload: unknown, userId?: string) {
  const expiresAt = new Date(Date.now() + CACHE_TTL_MS);
  await prisma.externalContextCache.upsert({
    where: { cacheKey },
    create: { cacheKey, category, payload: payload as object, expiresAt, userId },
    update: { payload: payload as object, expiresAt },
  });
}