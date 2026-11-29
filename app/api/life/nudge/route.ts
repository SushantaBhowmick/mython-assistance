import { getUserId } from "@/lib/auth/user";
import { handleRouteError } from "@/lib/api/handle-route-error";
import { jsonError, jsonOk } from "@/lib/api/response";
import { buildParentNudge } from "@/lib/life/agent-nudge";
import { getActiveWorkspace } from "@/lib/life/workspace";
import { prisma, withPrismaRetry } from "@/lib/prisma/client";

export async function GET(request: Request) {
  try {
    const userId = await getUserId();
    const workspace = await getActiveWorkspace(userId);
    const period =
      new URL(request.url).searchParams.get("period") === "evening" ? "evening" : "morning";

    const nudge = await buildParentNudge(userId, workspace.id, period);
    return jsonOk(nudge);
  } catch (error) {
    return handleRouteError(error, "[life/nudge]");
  }
}

/** Save nudge as an AI brief for history */
export async function POST(request: Request) {
  try {
    const userId = await getUserId();
    const workspace = await getActiveWorkspace(userId);
    const body = (await request.json()) as { period?: "morning" | "evening" };
    const period = body.period === "evening" ? "evening" : "morning";

    const nudge = await buildParentNudge(userId, workspace.id, period);
    await withPrismaRetry(() =>
      prisma.aiBrief.create({
        data: {
          userId,
          content: `## ${period === "morning" ? "Morning" : "Evening"} parent nudge\n\n${nudge.text}`,
        },
      }),
    );

    return jsonOk(nudge);
  } catch (error) {
    return handleRouteError(error, "[life/nudge/post]");
  }
}