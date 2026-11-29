import { getUserId } from "@/lib/auth/user";
import { handleRouteError } from "@/lib/api/handle-route-error";
import { jsonError, jsonOk } from "@/lib/api/response";
import { coachMessageSchema } from "@/lib/life/schemas";
import { coachReply } from "@/lib/life/coach";
import { getActiveWorkspace } from "@/lib/life/workspace";
import { prisma } from "@/lib/prisma/client";

export async function GET(request: Request) {
  try {
    const userId = await getUserId();
    const sessionId = new URL(request.url).searchParams.get("sessionId");
    if (!sessionId) {
      const workspace = await getActiveWorkspace(userId);
      const sessions = await prisma.coachSession.findMany({
        where: { userId, workspaceId: workspace.id },
        orderBy: { updatedAt: "desc" },
        take: 20,
      });
      return jsonOk({ sessions });
    }

    const session = await prisma.coachSession.findFirst({
      where: { id: sessionId, userId },
      include: { messages: { orderBy: { createdAt: "asc" } } },
    });
    if (!session) return jsonError("Session not found", 404);
    return jsonOk({ session });
  } catch (error) {
    return handleRouteError(error, "[life/coach/get]");
  }
}

export async function POST(request: Request) {
  try {
    const userId = await getUserId();
    const workspace = await getActiveWorkspace(userId);
    const parsed = coachMessageSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid", 400);

    const result = await coachReply(userId, workspace.id, parsed.data.sessionId, parsed.data.message, {
      topic: parsed.data.topic,
      mode: parsed.data.mode,
      channel: parsed.data.channel,
      persist: parsed.data.persist,
      history: parsed.data.history,
    });
    return jsonOk(result);
  } catch (error) {
    return handleRouteError(error, "[life/coach/post]");
  }
}