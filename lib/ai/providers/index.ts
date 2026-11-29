import "server-only";

import { anthropicProvider } from "@/lib/ai/providers/anthropic";
import { geminiProvider } from "@/lib/ai/providers/gemini";
import { groqProvider } from "@/lib/ai/providers/groq";
import type { AiProviderId, AiTextProvider } from "@/lib/ai/types";

const providers: Record<AiProviderId, AiTextProvider> = {
  groq: groqProvider,
  anthropic: anthropicProvider,
  gemini: geminiProvider,
};

export function getAiProvider(id: AiProviderId): AiTextProvider {
  return providers[id];
}

export function listConfiguredProviders(): AiProviderId[] {
  return (Object.keys(providers) as AiProviderId[]).filter((id) => providers[id].isConfigured());
}