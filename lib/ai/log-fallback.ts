import "server-only";

import type { AiProviderError } from "@/lib/ai/errors";
import type { AiProviderId } from "@/lib/ai/types";

export function formatProviderErrors(
  errors: Array<{ provider: AiProviderId; error: AiProviderError }>,
): string {
  return errors.map((e) => `${e.provider}: ${e.error.code} — ${e.error.message}`).join("; ");
}

export function logAiProviderFailure(
  taskType: string | undefined,
  providerId: AiProviderId,
  error: AiProviderError,
  nextProvider?: AiProviderId,
) {
  const task = taskType ?? "ai";
  const next = nextProvider ? ` → falling back to ${nextProvider}` : " → stopping (no fallback)";
  console.warn(
    `[ai/${task}] ${providerId} failed [${error.code}] (HTTP ${error.httpStatus ?? "n/a"}): ${error.message}${next}`,
  );
}