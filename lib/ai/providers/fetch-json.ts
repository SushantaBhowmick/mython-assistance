import "server-only";

import { AiProviderError, classifyHttpFailure } from "@/lib/ai/errors";
import type { AiProviderId } from "@/lib/ai/types";

export async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  provider: AiProviderId,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new AiProviderError(provider, "timeout", `Request timed out after ${timeoutMs}ms`);
    }
    throw new AiProviderError(
      provider,
      "provider_outage",
      error instanceof Error ? error.message : "Network request failed",
      { cause: error },
    );
  } finally {
    clearTimeout(timer);
  }
}

export async function readJsonOrThrow<T>(
  response: Response,
  provider: AiProviderId,
): Promise<T> {
  if (!response.ok) {
    const body = await response.text();
    throw classifyHttpFailure(provider, response.status, body);
  }
  try {
    return (await response.json()) as T;
  } catch (error) {
    throw new AiProviderError(provider, "invalid_response", "Failed to parse provider JSON", {
      cause: error,
    });
  }
}