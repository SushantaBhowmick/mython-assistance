import "server-only";

import { getGroqModel } from "@/lib/ai/config";
import { AiProviderError } from "@/lib/ai/errors";
import { fetchWithTimeout, readJsonOrThrow } from "@/lib/ai/providers/fetch-json";
import type { AiTextProvider, ProviderGenerateInput, ProviderGenerateOutput } from "@/lib/ai/types";

const PROVIDER_ID = "groq" as const;

function toOpenAiMessages(input: ProviderGenerateInput) {
  return input.messages.map((m) => ({ role: m.role, content: m.content }));
}

export const groqProvider: AiTextProvider = {
  id: PROVIDER_ID,

  isConfigured() {
    return Boolean(process.env.GROQ_API_KEY?.trim());
  },

  resolveModel() {
    return getGroqModel();
  },

  async generate(input: ProviderGenerateInput): Promise<ProviderGenerateOutput> {
    const apiKey = process.env.GROQ_API_KEY?.trim();
    if (!apiKey) {
      throw new AiProviderError(PROVIDER_ID, "not_configured", "GROQ_API_KEY is not configured");
    }

    const model = getGroqModel();
    const data = await readJsonOrThrow<{
      choices?: Array<{ message?: { content?: string | null } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
    }>(
      await fetchWithTimeout(
        "https://api.groq.com/openai/v1/chat/completions",
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model,
            messages: toOpenAiMessages(input),
            temperature: input.temperature,
            max_tokens: input.maxTokens,
          }),
        },
        input.timeoutMs,
        PROVIDER_ID,
      ),
      PROVIDER_ID,
    );

    const text = data.choices?.[0]?.message?.content?.trim();
    if (!text) {
      throw new AiProviderError(PROVIDER_ID, "empty_response", "Groq returned an empty response");
    }

    return {
      text,
      model,
      usage: data.usage
        ? {
            promptTokens: data.usage.prompt_tokens,
            completionTokens: data.usage.completion_tokens,
            totalTokens: data.usage.total_tokens,
          }
        : undefined,
    };
  },
};