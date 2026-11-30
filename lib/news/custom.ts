import { z } from "zod";

export const newsCustomTopicSchema = z.object({
  id: z
    .string()
    .regex(/^custom-[a-z0-9-]{1,28}$/, "Custom topic id must start with custom-")
    .max(40),
  label: z.string().min(1).max(40),
  feedUrl: z.string().url().max(500),
});

export type NewsCustomTopic = z.infer<typeof newsCustomTopicSchema>;

export const newsCustomTopicsSchema = z.array(newsCustomTopicSchema).max(8);

export function slugCustomTopicId(label: string) {
  const base = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 28);
  return `custom-${base || "feed"}`;
}

export function parseNewsCustomTopics(raw: unknown): NewsCustomTopic[] {
  const parsed = newsCustomTopicsSchema.safeParse(raw);
  return parsed.success ? parsed.data : [];
}

export function customTopicsById(topics: NewsCustomTopic[]) {
  return new Map(topics.map((t) => [t.id, t]));
}