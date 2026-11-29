import "server-only";

import type { AiGenerateResult, AiProviderId } from "@/lib/ai/types";

export interface AiUsageRecord {
  at: string;
  taskType: string;
  userId?: string;
  provider: AiProviderId;
  model: string;
  latencyMs: number;
  fellBack: boolean;
  fallbackFrom?: AiProviderId;
  fallbackReason?: string;
  usage?: AiGenerateResult["usage"];
  errorCode?: string;
}

const MAX_RECORDS = 200;
const records: AiUsageRecord[] = [];

export function recordAiSuccess(
  taskType: string,
  result: AiGenerateResult,
  userId?: string,
): void {
  records.push({
    at: new Date().toISOString(),
    taskType,
    userId,
    provider: result.provider,
    model: result.model,
    latencyMs: result.latencyMs,
    fellBack: result.fellBack,
    fallbackFrom: result.fallbackFrom,
    fallbackReason: result.fallbackReason,
    usage: result.usage,
  });
  trim();
}

export function recordAiFailure(
  taskType: string,
  error: { code?: string; message: string },
  userId?: string,
): void {
  records.push({
    at: new Date().toISOString(),
    taskType,
    userId,
    provider: "groq",
    model: "",
    latencyMs: 0,
    fellBack: false,
    errorCode: error.code,
  });
  trim();
}

export function getRecentAiUsage(limit = 50): AiUsageRecord[] {
  return records.slice(-limit).reverse();
}

function trim() {
  if (records.length > MAX_RECORDS) {
    records.splice(0, records.length - MAX_RECORDS);
  }
}