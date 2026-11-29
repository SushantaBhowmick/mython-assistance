import { getUserId } from "@/lib/auth/user";
import { handleRouteError } from "@/lib/api/handle-route-error";
import { jsonError, jsonOk } from "@/lib/api/response";
import { loadTodayCapacity } from "@/lib/life/capacity";
import { suggestTasksFromSchedule } from "@/lib/life/suggest-day-tasks";
import { getActiveWorkspace } from "@/lib/life/workspace";
import { prisma, withPrismaRetry } from "@/lib/prisma/client";
import { z } from "zod";

export async function GET() {
  try {
    const userId = await getUserId();
    const workspace = await getActiveWorkspace(userId);
    const capacity = await loadTodayCapacity(userId, workspace.id);
    const suggestions = suggestTasksFromSchedule(capacity.scheduleBlocks);

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    const existing = await prisma.task.findMany({
      where: {
        userId,
        workspaceId: workspace.id,
        source: "PLAN",
        dueAt: { gte: todayStart, lte: todayEnd },
      },
      select: { title: true },
    });
    const existingTitles = new Set(existing.map((t) => t.title));

    const filtered = suggestions.filter((s) => !existingTitles.has(s.title));

    return jsonOk({ suggestions: filtered, alreadyCreated: existing.length });
  } catch (error) {
    return handleRouteError(error, "[life/day/suggest-tasks/get]");
  }
}

const confirmSchema = z.object({
  titles: z.array(z.string().min(1).max(200)).optional(),
  confirmAll: z.boolean().optional(),
});

export async function POST(request: Request) {
  try {
    const userId = await getUserId();
    const workspace = await getActiveWorkspace(userId);
    const capacity = await loadTodayCapacity(userId, workspace.id);
    const suggestions = suggestTasksFromSchedule(capacity.scheduleBlocks);

    const body = await request.json();
    const parsed = confirmSchema.safeParse(body);
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid", 400);

    const toCreate =
      parsed.data.confirmAll === true
        ? suggestions
        : suggestions.filter((s) => parsed.data.titles?.includes(s.title));

    if (toCreate.length === 0) {
      return jsonOk({ created: 0 });
    }

    const created = await withPrismaRetry(() =>
      prisma.task.createMany({
        data: toCreate.map((s) => ({
          userId,
          workspaceId: workspace.id,
          title: s.title,
          description: s.description,
          estimatedMinutes: s.estimatedMinutes,
          dueAt: new Date(s.dueAt),
          source: "PLAN",
          status: "TODO",
          priority: s.blockKind === "learning" ? "HIGH" : "MEDIUM",
        })),
      }),
    );

    return jsonOk({ created: created.count });
  } catch (error) {
    return handleRouteError(error, "[life/day/suggest-tasks/post]");
  }
}