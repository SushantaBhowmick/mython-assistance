import "server-only";

import {
  FALLBACK_PROVIDER_ORDER,
  getDefaultTimeoutMs,
  getPrimaryProvider,
  isFallbackEnabled,
} from "@/lib/ai/config";
import { AiGatewayError, AiProviderError } from "@/lib/ai/errors";
import { getAiProvider, listConfiguredProviders } from "@/lib/ai/providers";
import { persistAiInteraction, persistAiInteractionError } from "@/lib/ai/persist";
import { recordAiFailure, recordAiSuccess } from "@/lib/ai/usage";
import type { AiGenerateOptions, AiGenerateResult, AiMessage, AiProviderId } from "@/lib/ai/types";

const DEFAULT_MAX_TOKENS = 1024;
const DEFAULT_TEMPERATURE = 0.7;

export function isAiConfigured(): boolean {
  return listConfiguredProviders().length > 0;
}

export function isProviderConfigured(id: AiProviderId): boolean {
  return getAiProvider(id).isConfigured();
}

export function getAiStatus() {
  const configured = listConfiguredProviders();
  return {
    configured: configured.length > 0,
    primary: getPrimaryProvider(),
    fallbackEnabled: isFallbackEnabled(),
    providers: configured,
  };
}

export async function aiGenerate(options: AiGenerateOptions): Promise<AiGenerateResult> {
  const messages = normalizeMessages(options);
  const prompt = messages.filter((m) => m.role === "user").at(-1)?.content ?? "";
  const chain = resolveProviderChain(options);
  if (chain.length === 0) {
    const err = new AiGatewayError(
      "all_providers_failed",
      "No AI providers are configured. Set GROQ_API_KEY or ANTHROPIC_API_KEY.",
    );
    recordAiFailure(options.taskType, { code: err.code, message: err.message }, options.userId);
    throw err;
  }

  const timeoutMs = options.timeoutMs ?? getDefaultTimeoutMs();
  const maxTokens = options.maxTokens ?? DEFAULT_MAX_TOKENS;
  const temperature = options.temperature ?? DEFAULT_TEMPERATURE;

  const errors: Array<{ provider: AiProviderId; error: AiProviderError }> = [];

  for (let index = 0; index < chain.length; index++) {
    const providerId = chain[index]!;
    const provider = getAiProvider(providerId);
    const started = Date.now();

    try {
      const output = await provider.generate({
        prompt,
        messages,
        temperature,
        maxTokens,
        timeoutMs,
      });

      const result: AiGenerateResult = {
        text: output.text,
        provider: providerId,
        model: output.model,
        latencyMs: Date.now() - started,
        usage: output.usage,
        fellBack: index > 0,
        fallbackFrom: index > 0 ? chain[0] : undefined,
        fallbackReason:
          index > 0 ? errors.map((e) => `${e.provider}:${e.error.code}`).join("; ") : undefined,
      };

      recordAiSuccess(options.taskType, result, options.userId);
      void persistAiInteraction(options.userId, options.taskType, result);
      return result;
    } catch (error) {
      const providerError =
        error instanceof AiProviderError
          ? error
          : new AiProviderError(
              providerId,
              "unknown",
              error instanceof Error ? error.message : "Unknown provider error",
            );
      errors.push({ provider: providerId, error: providerError });

      const isLast = index === chain.length - 1;
      const shouldTryFallback =
        !options.skipFallback && isFallbackEnabled() && providerError.fallbackEligible;

      if (isLast || !shouldTryFallback) {
        break;
      }
    }
  }

  const summary = errors.map((e) => `${e.provider} (${e.error.code})`).join(", ");
  const err = new AiGatewayError(
    "all_providers_failed",
    errors.length > 0 ? `All AI providers failed: ${summary}` : "AI generation failed",
  );
  recordAiFailure(
    options.taskType,
    { code: err.code, message: err.message },
    options.userId,
  );
  void persistAiInteractionError(options.userId, options.taskType, err.code);
  throw err;
}

/** @deprecated Use aiGenerate instead. */
export async function generateText(prompt: string, taskType = "text"): Promise<string> {
  const result = await aiGenerate({ taskType, prompt });
  return result.text;
}

function normalizeMessages(options: AiGenerateOptions): AiMessage[] {
  if (options.messages && options.messages.length > 0) {
    return options.messages;
  }
  const prompt = options.prompt?.trim();
  if (!prompt) {
    throw new AiGatewayError("invalid_request", "Either prompt or messages is required");
  }
  return [{ role: "user", content: prompt }];
}

function resolveProviderChain(options: AiGenerateOptions): AiProviderId[] {
  const configured = new Set(listConfiguredProviders());
  const primary = getPrimaryProvider();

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