import { z } from "zod";

import { newsCustomTopicsSchema } from "@/lib/news/custom";

export const newsFeedQuerySchema = z.object({
  topic: z.string().max(40).optional(),
  page: z.coerce.number().int().min(1).max(100).optional(),
  pageSize: z.coerce.number().int().min(1).max(20).optional(),
});

export const newsPreferencesSchema = z.object({
  newsTopics: z.array(z.string().max(40)).min(1).max(16),
  customTopics: newsCustomTopicsSchema.optional(),
});