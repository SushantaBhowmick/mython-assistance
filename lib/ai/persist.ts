import "server-only";

import { prisma } from "@/lib/prisma/client";
import type { AiGenerateResult } from "@/lib/ai/types";

export async function persistAiInteraction(
  userId: string | undefined,
  taskType: string,
  result: AiGenerateResult,
) {
  if (!userId) return;
  try {
    await prisma.aIInteraction.create({
      data: {
        userId,
        taskType,
        provider: result.provider,
        model: result.model,
        latencyMs: result.latencyMs,
        fellBack: result.fellBack,
        fallbackFrom: result.fallbackFrom,
        promptTokens: result.usage?.promptTokens,
        completionTokens: result.usage?.completionTokens,
      },
    });
  } catch {
    // Non-fatal
  }
}

export async function persistAiInteractionError(
  userId: string | undefined,
  taskType: string,
  errorCode: string,
) {
  if (!userId) return;
  try {
    await prisma.aIInteraction.create({
      data: {
        userId,
        taskType,
        provider: "none",
        model: "",
        latencyMs: 0,
        errorCode,
      },
    });
  } catch {
    // Non-fatal
  }
}