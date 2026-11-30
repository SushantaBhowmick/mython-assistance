import { getUserId } from "@/lib/auth/user";
import { handleRouteError } from "@/lib/api/handle-route-error";
import { jsonError } from "@/lib/api/response";
import { generateCoachReplyStream, type CoachTurn } from "@/lib/life/coach";
import { coachMessageSchema } from "@/lib/life/schemas";
import { getActiveWorkspace } from "@/lib/life/workspace";
import { isAiConfigured } from "@/lib/ai";

export const runtime = "nodejs";

function sseLine(data: Record<string, unknown>) {
  return `data: ${JSON.stringify(data)}\n\n`;
}

export async function POST(request: Request) {
  try {
    const userId = await getUserId();
    const workspace = await getActiveWorkspace(userId);
    const parsed = coachMessageSchema.safeParse(await request.json());
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message ?? "Invalid", 400);
    }

    if (!isAiConfigured()) {
      return jsonError("AI not configured", 503);
    }

    const mode = parsed.data.mode ?? "plan";
    const channel = parsed.data.channel ?? "text";
    const history: CoachTurn[] = [
      ...(parsed.data.history ?? []),
      { role: "USER", content: parsed.data.message },
    ];

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          const meta = await generateCoachReplyStream(
            userId,
            workspace.id,
            history,
            mode,
            channel,
            (chunk) => {
              controller.enqueue(encoder.encode(sseLine({ type: "token", text: chunk })));
            },
          );

          controller.enqueue(
            encoder.encode(
              sseLine({
                type: "done",
                reply: meta.reply,
                speakText: meta.speakText,
                provider: meta.provider,
                model: meta.model,
                latencyMs: meta.latencyMs,
                fellBack: meta.fellBack,
                fallbackFrom: meta.fallbackFrom,
                fallbackReason: meta.fallbackReason,
                mode,
              }),
            ),
          );
        } catch (error) {
          const message = error instanceof Error ? error.message : "Stream failed";
          controller.enqueue(encoder.encode(sseLine({ type: "error", error: message })));
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    return handleRouteError(error, "[life/coach/stream]");
  }
}