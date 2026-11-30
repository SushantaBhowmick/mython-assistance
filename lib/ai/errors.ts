import "server-only";

import type { AiProviderId } from "@/lib/ai/types";

export type AiErrorCode =
  | "not_configured"
  | "timeout"
  | "rate_limit"
  | "quota"
  | "auth"
  | "network_blocked"
  | "provider_outage"
  | "empty_response"
  | "invalid_response"
  | "client_error"
  | "unknown";

export class AiProviderError extends Error {
  readonly provider: AiProviderId;
  readonly code: AiErrorCode;
  readonly httpStatus?: number;
  readonly retryable: boolean;
  readonly fallbackEligible: boolean;

  constructor(
    provider: AiProviderId,
    code: AiErrorCode,
    message: string,
    options?: { httpStatus?: number; cause?: unknown },
  ) {
    super(message, options?.cause ? { cause: options.cause } : undefined);
    this.name = "AiProviderError";
    this.provider = provider;
    this.code = code;
    this.httpStatus = options?.httpStatus;
    this.retryable = isRetryableCode(code);
    this.fallbackEligible = isFallbackEligibleCode(code);
  }
}

export class AiGatewayError extends Error {
  readonly code: "all_providers_failed" | "invalid_request";

  constructor(code: "all_providers_failed" | "invalid_request", message: string) {
    super(message);
    this.name = "AiGatewayError";
    this.code = code;
  }
}

function isRetryableCode(code: AiErrorCode): boolean {
  return (
    code === "timeout" ||
    code === "rate_limit" ||
    code === "quota" ||
    code === "provider_outage" ||
    code === "empty_response"
  );
}

function isFallbackEligibleCode(code: AiErrorCode): boolean {
  if (code === "client_error" || code === "invalid_response") {
    return false;
  }
  if (code === "network_blocked") {
    return process.env.AI_FALLBACK_ON_NETWORK_BLOCK?.trim().toLowerCase() === "true";
  }
  if (code === "auth") {
    return true;
  }
  return isRetryableCode(code) || code === "unknown";
}

export function classifyHttpFailure(
  provider: AiProviderId,
  status: number,
  bodySnippet: string,
): AiProviderError {
  const snippet = bodySnippet.slice(0, 240);

  if (status === 403 && /network settings|access denied/i.test(bodySnippet)) {
    return new AiProviderError(
      provider,
      "network_blocked",
      `Network or region blocked (${status}): ${snippet}`,
      { httpStatus: status },
    );
  }
  if (status === 401 || status === 403) {
    return new AiProviderError(provider, "auth", `Authentication failed (${status}): ${snippet}`, {
      httpStatus: status,
    });
  }
  if (status === 429) {
    return new AiProviderError(provider, "rate_limit", `Rate limited (${status}): ${snippet}`, {
      httpStatus: status,
    });
  }
  if (status === 402 || status === 408) {
    return new AiProviderError(provider, "quota", `Quota or billing issue (${status}): ${snippet}`, {
      httpStatus: status,
    });
  }
  if (status >= 500) {
    return new AiProviderError(provider, "provider_outage", `Provider error (${status}): ${snippet}`, {
      httpStatus: status,
    });
  }
  if (status >= 400) {
    return new AiProviderError(provider, "client_error", `Request rejected (${status}): ${snippet}`, {
      httpStatus: status,
    });
  }
  return new AiProviderError(provider, "unknown", `Unexpected status (${status}): ${snippet}`, {
    httpStatus: status,
  });
}