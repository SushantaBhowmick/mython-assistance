import "server-only";

import type { AiProviderId } from "@/lib/ai/types";

const DEFAULT_PRIMARY: AiProviderId = "groq";
const DEFAULT_TIMEOUT_MS = 30_000;

function parsePrimaryProvider(raw: string | undefined): AiProviderId {
  const value = raw?.trim().toLowerCase();
  if (value === "groq" || value === "anthropic" || value === "gemini") {
    return value;
  }
  return DEFAULT_PRIMARY;
}

export function isFallbackEnabled(): boolean {
  const raw = process.env.AI_FALLBACK_ENABLED?.trim().toLowerCase();
  if (raw === "false" || raw === "0" || raw === "no") return false;
  return true;
}

export function getPrimaryProvider(): AiProviderId {
  return parsePrimaryProvider(process.env.AI_PRIMARY_PROVIDER);
}

export function getDefaultTimeoutMs(): number {
  const parsed = Number(process.env.AI_TIMEOUT_MS);
  if (Number.isFinite(parsed) && parsed > 0) {
    return Math.min(parsed, 120_000);
  }
  return DEFAULT_TIMEOUT_MS;
}

/** Fixed fallback order after primary (v2: Groq → Anthropic; Gemini remains optional legacy). */
export const FALLBACK_PROVIDER_ORDER: AiProviderId[] = ["groq", "anthropic", "gemini"];

export function getGroqModel(): string {
  return process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-20b";
}

export function getAnthropicModel(): string {
  return process.env.ANTHROPIC_MODEL?.trim() || "claude-haiku-4-5";
}

/** Newer Anthropic models reject the legacy `temperature` field on the Messages API. */
export function anthropicSupportsTemperature(model: string): boolean {
  const m = model.toLowerCase();
  return !(
    m.includes("haiku-5-5") ||
    m.includes("claude-haiku-5-5") ||
    m.includes("sonnet-5") ||
    m.includes("opus-5")
  );
}

export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || "gemini-2.0-flash";
}