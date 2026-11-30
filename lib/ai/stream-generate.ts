import "server-only";

import {
  anthropicSupportsTemperature,
  getAnthropicModel,
  getDefaultTimeoutMs,
  getGroqModel,
  isFallbackEnabled,
} from "@/lib/ai/config";
import { resolveProviderChain } from "@/lib/ai/resolve-chain";
import { AiGatewayError, AiProviderError, classifyHttpFailure } from "@/lib/ai/errors";
import { formatProviderErrors, logAiProviderFailure } from "@/lib/ai/log-fallback";
import { getAiProvider } from "@/lib/ai/providers";
import { fetchWithTimeout } from "@/lib/ai/providers/fetch-json";
import type { AiGenerateOptions, AiMessage, AiProviderId } from "@/lib/ai/types";

async function streamAnthropic(
  messages: AiMessage[],
  maxTokens: number,
  temperature: number,
  timeoutMs: number,
  onToken: (chunk: string) => void,
): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  if (!apiKey) throw new AiProviderError("anthropic", "not_configured", "No Anthropic key");

  const model = getAnthropicModel();
  const systemParts = messages.filter((m) => m.role === "system").map((m) => m.content);
  const system = systemParts.length > 0 ? systemParts.join("\n\n") : undefined;
  const apiMessages = messages
    .filter((m) => m.role === "user" || m.role === "assistant")
    .map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    }));

  const body: Record<string, unknown> = {
    model,
    max_tokens: maxTokens,
    stream: true,
    messages: apiMessages,
    ...(system ? { system } : {}),
  };
  if (anthropicSupportsTemperature(model)) {
    body.temperature = temperature;
  }

  const response = await fetchWithTimeout(
    "https://api.anthropic.com/v1/messages",
    {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    },
    timeoutMs,
    "anthropic",
  );

  if (!response.ok) {
  const errBody = await response.text();
    throw classifyHttpFailure("anthropic", response.status, errBody);
  }

  if (!response.body) {
    throw new AiProviderError("anthropic", "invalid_response", "No response body");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let full = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const payload = trimmed.slice(5).trim();
      if (!payload || payload === "[DONE]") continue;
      try {
        const event = JSON.parse(payload) as {
          type?: string;
          delta?: { type?: string; text?: string };
        };
        const text =
          event.type === "content_block_delta" && event.delta?.type === "text_delta"
            ? (event.delta.text ?? "")
            : "";
        if (text) {
          full += text;
          onToken(text);
        }
      } catch {
        /* skip partial json */
      }
    }
  }

  return full.trim();
}

async function streamGroq(
  messages: AiMessage[],
  maxTokens: number,
  temperature: number,
  timeoutMs: number,
  onToken: (chunk: string) => void,
): Promise<string> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) throw new AiProviderError("groq", "not_configured", "No Groq key");

  const model = getGroqModel();
  const response = await fetchWithTimeout(
    "https://api.groq.com/openai/v1/chat/completions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: messages.map((m) => ({ role: m.role, content: m.content })),
        temperature,
        max_tokens: maxTokens,
        stream: true,
      }),
    },
    timeoutMs,
    "groq",
  );

  if (!response.ok) {
    throw classifyHttpFailure("groq", response.status, await response.text());
  }

  if (!response.body) {
    throw new AiProviderError("groq", "invalid_response", "No response body");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let full = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const payload = trimmed.slice(5).trim();
      if (payload === "[DONE]") continue;
      try {
        const json = JSON.parse(payload) as {
          choices?: Array<{ delta?: { content?: string } }>;
        };
        const chunk = json.choices?.[0]?.delta?.content ?? "";
        if (chunk) {
          full += chunk;
          onToken(chunk);
        }
      } catch {
        /* skip */
      }
    }
  }

  return full.trim();
}

export type StreamGenerateResult = {
  text: string;
  provider: AiProviderId;
  model: string;
  latencyMs: number;
  fellBack: boolean;
  fallbackFrom?: AiProviderId;
  fallbackReason?: string;
};

export async function aiGenerateStream(
  options: AiGenerateOptions,
  onToken: (chunk: string) => void,
): Promise<StreamGenerateResult> {
  const messages =
    options.messages && options.messages.length > 0
      ? options.messages
      : options.prompt
        ? [{ role: "user" as const, content: options.prompt }]
        : [];

  if (messages.length === 0) {
    throw new AiGatewayError("invalid_request", "messages or prompt required");
  }

  const chain = resolveProviderChain(options);
  if (chain.length === 0) {
    throw new AiGatewayError("all_providers_failed", "No AI providers configured");
  }

  const timeoutMs = options.timeoutMs ?? getDefaultTimeoutMs();
  const maxTokens = options.maxTokens ?? 1024;
  const temperature = options.temperature ?? 0.7;
  const errors: Array<{ provider: AiProviderId; error: AiProviderError }> = [];

  for (let index = 0; index < chain.length; index++) {
    const providerId = chain[index]!;
    const provider = getAiProvider(providerId);
    const started = Date.now();

    try {
      let text: string;
      let model: string;

      if (providerId === "anthropic") {
        model = getAnthropicModel();
        text = await streamAnthropic(messages, maxTokens, temperature, timeoutMs, onToken);
      } else if (providerId === "groq") {
        model = getGroqModel();
        const prompt = messages.filter((m) => m.role === "user").at(-1)?.content ?? "";
        try {
          text = await streamGroq(messages, maxTokens, temperature, timeoutMs, onToken);
        } catch (streamErr) {
          if (streamErr instanceof AiProviderError && !streamErr.fallbackEligible) {
            throw streamErr;
          }
          if (streamErr instanceof AiProviderError && streamErr.code !== "empty_response") {
            errors.push({ provider: providerId, error: streamErr });
            logAiProviderFailure(options.taskType, providerId, streamErr);
          }
          text = "";
        }
        if (!text) {
          try {
            const out = await provider.generate({
              prompt,
              messages,
              temperature,
              maxTokens,
              timeoutMs,
            });
            text = out.text;
            if (text) onToken(text);
          } catch (genErr) {
            if (genErr instanceof AiProviderError) {
              if (!errors.some((e) => e.provider === providerId)) {
                errors.push({ provider: providerId, error: genErr });
              }
              throw genErr;
            }
            throw genErr;
          }
        }
      } else {
        const out = await provider.generate({
          prompt: messages.filter((m) => m.role === "user").at(-1)?.content ?? "",
          messages,
          temperature,
          maxTokens,
          timeoutMs,
        });
        text = out.text;
        model = out.model;
        onToken(text);
      }

      if (!text) {
        throw new AiProviderError(providerId, "empty_response", "Empty stream");
      }

      return {
        text,
        provider: providerId,
        model,
        latencyMs: Date.now() - started,
        fellBack: index > 0,
        fallbackFrom: index > 0 ? chain[0] : undefined,
        fallbackReason: index > 0 ? formatProviderErrors(errors) : undefined,
      };
    } catch (error) {
      const providerError =
        error instanceof AiProviderError
          ? error
          : new AiProviderError(
              providerId,
              "unknown",
              error instanceof Error ? error.message : "Stream failed",
            );
      if (!errors.some((e) => e.provider === providerId && e.error.code === providerError.code)) {
        errors.push({ provider: providerId, error: providerError });
      }

      const isLast = index === chain.length - 1;
      const shouldTryFallback =
        !options.skipFallback && isFallbackEnabled() && providerError.fallbackEligible;
      const nextProvider = !isLast && shouldTryFallback ? chain[index + 1] : undefined;

      logAiProviderFailure(options.taskType, providerId, providerError, nextProvider);

      if (isLast || !shouldTryFallback) break;
    }
  }

  const summary = errors.map((e) => `${e.provider} (${e.error.code})`).join(", ");
  throw new AiGatewayError("all_providers_failed", `All AI providers failed: ${summary}`);
}