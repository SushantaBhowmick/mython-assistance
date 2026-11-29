import { endOfDay, startOfDay } from "date-fns";

import { jsonError, jsonOk } from "@/lib/api/response";
import { buildParentNudge } from "@/lib/life/agent-nudge";
import { syncCalendarBusyBlocks } from "@/lib/life/calendar-sync";
import { ensureDefaultWorkspace } from "@/lib/life/workspace";
import { prisma } from "@/lib/prisma/client";

function authorize(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const auth = request.headers.get("authorization");
  const header = request.headers.get("x-cron-secret");
  return auth === `Bearer ${secret}` || header === secret;
}

function periodForHour(hour: number): "morning" | "evening" {
  return hour >= 17 ? "evening" : "morning";
}

export async function GET(request: Request) {
  if (!authorize(request)) return jsonError("Unauthorized", 401);

  const ownerId = process.env.OWNER_USER_ID;
  if (!ownerId) return jsonError("OWNER_USER_ID not set", 503);

  const workspace = await ensureDefaultWorkspace(ownerId);
  await syncCalendarBusyBlocks(ownerId);

  const today = new Date();
  const period = periodForHour(today.getHours());

  const nudge = await buildParentNudge(ownerId, workspace.id, period);

  const todayStart = startOfDay(today);
  const existingBriefToday = await prisma.aiBrief.findFirst({
    where: {
      userId: ownerId,
      createdAt: { gte: todayStart },
      content: { startsWith: `## ${period === "morning" ? "Morning" : "Evening"} parent nudge` },
    },
  });

  if (!existingBriefToday) {
    await prisma.aiBrief.create({
      data: {
        userId: ownerId,
        content: `## ${period === "morning" ? "Morning" : "Evening"} parent nudge (cron)\n\n${nudge.text}`,
      },
    });
  }

  const tasks = await prisma.task.findMany({
    where: {
      userId: ownerId,
      OR: [{ workspaceId: workspace.id }, { workspaceId: null }],
      status: { in: ["TODO", "IN_PROGRESS"] },
      dueAt: { gte: todayStart, lte: endOfDay(today) },
    },
  });

  return jsonOk({
    ok: true,
    period,
    tasksToday: tasks.length,
    calendarSynced: true,
    nudgeSaved: !existingBriefToday,
  });
}