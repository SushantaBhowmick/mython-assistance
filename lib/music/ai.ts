import "server-only";

import { aiGenerate } from "@/lib/ai";

/**
 * Example server-side hook for Music features. Call from a route handler, not from client components.
 */
export async function suggestMusicSearchQuery(
  userIntent: string,
  userId: string,
): Promise<{ query: string; provider: string; model: string }> {
  const result = await aiGenerate({
    taskType: "music-search-suggest",
    userId,
    temperature: 0.4,
    maxTokens: 64,
    prompt: `Turn this listening intent into a short YouTube music search query (3-6 words, no quotes).
Intent: ${userIntent.trim()}
Reply with only the search query text.`,
  });

  return {
    query: result.text.replace(/^["']|["']$/g, "").trim(),
    provider: result.provider,
    model: result.model,
  };
}