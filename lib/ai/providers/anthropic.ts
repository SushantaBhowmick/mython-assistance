import "server-only";

import { anthropicSupportsTemperature, getAnthropicModel } from "@/lib/ai/config";
import { AiProviderError } from "@/lib/ai/errors";
import { fetchWithTimeout, readJsonOrThrow } from "@/lib/ai/providers/fetch-json";
import type { AiTextProvider, ProviderGenerateInput, ProviderGenerateOutput } from "@/lib/ai/types";

const PROVIDER_ID = "anthropic" as const;

export const anthropicProvider: AiTextProvider = {
  id: PROVIDER_ID,

  isConfigured() {
    return Boolean(process.env.ANTHROPIC_API_KEY?.trim());
  },

  resolveModel() {
    return getAnthropicModel();
  },

  async generate(input: ProviderGenerateInput): Promise<ProviderGenerateOutput> {
    const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
    if (!apiKey) {
      throw new AiProviderError(
        PROVIDER_ID,
        "not_configured",
        "ANTHROPIC_API_KEY is not configured",
      );
    }

    const model = getAnthropicModel();
    const systemParts = input.messages.filter((m) => m.role === "system").map((m) => m.content);
    const system = systemParts.length > 0 ? systemParts.join("\n\n") : undefined;
    const messages = input.messages
      .filter((m) => m.role === "user" || m.role === "assistant")
      .map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      }));

    const requestBody: Record<string, unknown> = {
      model,
      max_tokens: input.maxTokens,
      ...(system ? { system } : {}),
      messages: messages.length > 0 ? messages : [{ role: "user", content: input.prompt }],
    };
    if (anthropicSupportsTemperature(model)) {
      requestBody.temperature = input.temperature;
    }

    const data = await readJsonOrThrow<{
      content?: Array<{ type?: string; text?: string }>;
      usage?: { input_tokens?: number; output_tokens?: number };
    }>(
      await fetchWithTimeout(
        "https://api.anthropic.com/v1/messages",
        {
          method: "POST",
          headers: {
            "x-api-key": apiKey,
            "anthropic-version": "2023-06-01",
            "Content-Type": "application/json",
          },
          body: JSON.stringify(requestBody),
        },
        input.timeoutMs,
        PROVIDER_ID,
      ),
      PROVIDER_ID,
    );

    const text = data.content
      ?.filter((block) => block.type === "text")
      .map((block) => block.text ?? "")
      .join("")
      .trim();

    if (!text) {
      throw new AiProviderError(
        PROVIDER_ID,
        "empty_response",
        "Anthropic returned an empty response",
      );
    }

    const inputTokens = data.usage?.input_tokens;
    const outputTokens = data.usage?.output_tokens;

    return {
      text,
      model,
      usage:
        inputTokens !== undefined || outputTokens !== undefined
          ? {
              promptTokens: inputTokens,
              completionTokens: outputTokens,
              totalTokens:
                inputTokens !== undefined && outputTokens !== undefined
                  ? inputTokens + outputTokens
                  : undefined,
            }
          : undefined,
    };
  },
};