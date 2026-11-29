import "server-only";

/**
 * @deprecated Legacy Gemini helper. Prefer `aiGenerate` from `@/lib/ai`.
 */
import { aiGenerate, isProviderConfigured } from "@/lib/ai/gateway";

export function isGeminiConfigured() {
  return isProviderConfigured("gemini");
}

export async function generateGeminiText(prompt: string): Promise<string> {
  const result = await aiGenerate({
    taskType: "legacy-gemini",
    prompt,
    skipFallback: true,
  });
  return result.text;
}