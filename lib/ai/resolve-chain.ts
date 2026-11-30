import "server-only";

import { FALLBACK_PROVIDER_ORDER, getPrimaryProvider, isFallbackEnabled } from "@/lib/ai/config";
import { listConfiguredProviders } from "@/lib/ai/providers";
import type { AiGenerateOptions, AiProviderId } from "@/lib/ai/types";

/** Prefer Groq whenever it is configured (Anthropic only as fallback). */
export function getEffectivePrimaryProvider(): AiProviderId {
  const configured = new Set(listConfiguredProviders());
  if (configured.has("groq")) return "groq";
  return getPrimaryProvider();
}

export function resolveProviderChain(options: AiGenerateOptions): AiProviderId[] {
  const configured = new Set(listConfiguredProviders());
  const primary = getEffectivePrimaryProvider();

  if (options.skipFallback || !isFallbackEnabled()) {
    return configured.has(primary) ? [primary] : [];
  }

  const ordered: AiProviderId[] = [];
  const push = (id: AiProviderId) => {
    if (configured.has(id) && !ordered.includes(id)) {
      ordered.push(id);
    }
  };

  push(primary);
  for (const id of FALLBACK_PROVIDER_ORDER) {
    if (id !== primary) push(id);
  }

  return ordered;
}