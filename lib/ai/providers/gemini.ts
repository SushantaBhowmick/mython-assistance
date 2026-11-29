import "server-only";

import { getGeminiModel } from "@/lib/ai/config";
import { AiProviderError } from "@/lib/ai/errors";
import { fetchWithTimeout, readJsonOrThrow } from "@/lib/ai/providers/fetch-json";
import type { AiTextProvider, ProviderGenerateInput, ProviderGenerateOutput } from "@/lib/ai/types";

const PROVIDER_ID = "gemini" as const;

function messagesToGeminiText(input: ProviderGenerateInput): string {
  if (input.messages.length === 1 && input.messages[0]?.role === "user") {
    return input.prompt;
  }
  return input.messages
    .map((m) => `${m.role.toUpperCase()}: ${m.content}`)
    .join("\n\n");
}

export const geminiProvider: AiTextProvider = {
  id: PROVIDER_ID,

  isConfigured() {
    return Boolean(process.env.GEMINI_API_KEY?.trim());
  },

  resolveModel() {
    return getGeminiModel();
  },

  async generate(input: ProviderGenerateInput): Promise<ProviderGenerateOutput> {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      throw new AiProviderError(PROVIDER_ID, "not_configured", "GEMINI_API_KEY is not configured");
    }

    const model = getGeminiModel();
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

    const data = await readJsonOrThrow<{
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    }>(
      await fetchWithTimeout(
        url,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: messagesToGeminiText(input) }] }],
            generationConfig: {
              temperature: input.temperature,
              maxOutputTokens: input.maxTokens,
            },
          }),
        },
        input.timeoutMs,
        PROVIDER_ID,
      ),
      PROVIDER_ID,
    );

    const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    if (!text) {
      throw new AiProviderError(PROVIDER_ID, "empty_response", "Gemini returned an empty response");
    }

    return { text, model };
  },
};