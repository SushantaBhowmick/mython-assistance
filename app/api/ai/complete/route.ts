import { getUserId } from "@/lib/auth/user";
import { handleRouteError } from "@/lib/api/handle-route-error";
import { jsonError, jsonOk } from "@/lib/api/response";
import { aiGenerate, isAiConfigured } from "@/lib/ai";
import { canUseAiComplete, markAiCompleteUsed } from "@/lib/ai/rate-limit";
import { aiCompleteSchema } from "@/lib/ai/schemas";

/**
 * Generic server-side AI completion for any Mython feature (brief, music, learning, etc.).
 * Keys stay on the server; pass only prompts/messages you are willing to send to the provider.
 */
export async function POST(request: Request) {
  try {
    if (!isAiConfigured()) {
      return jsonError(
        "AI is not configured. Add GROQ_API_KEY or ANTHROPIC_API_KEY to your environment.",
        503,
      );
    }

    const userId = await getUserId();
    const limit = canUseAiComplete(userId);
    if (!limit.ok) {
      return jsonError(`Please wait ${limit.retryAfterSec}s before another AI request`, 429);
    }

    const body = await request.json();
    const parsed = aiCompleteSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message ?? "Invalid input", 400);
    }

    const result = await aiGenerate({
      taskType: parsed.data.taskType,
      prompt: parsed.data.prompt,
      messages: parsed.data.messages,
      temperature: parsed.data.temperature,
      maxTokens: parsed.data.maxTokens,
      userId,
    });

    markAiCompleteUsed(userId);

    return jsonOk({
      text: result.text,
      provider: result.provider,
      model: result.model,
      latencyMs: result.latencyMs,
      usage: result.usage,
      fellBack: result.fellBack,
      fallbackFrom: result.fallbackFrom,
    });
  } catch (error) {
    return handleRouteError(error, "[ai/complete]");
  }
}