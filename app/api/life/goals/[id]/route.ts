import { getUserId } from "@/lib/auth/user";
import { handleRouteError } from "@/lib/api/handle-route-error";
import { jsonError, jsonOk } from "@/lib/api/response";
import { updateGoalSchema } from "@/lib/life/schemas";
import { serializeGoal } from "@/lib/life/serialize";
import { getActiveWorkspace } from "@/lib/life/workspace";
import { prisma, withPrismaRetry } from "@/lib/prisma/client";

interface Ctx { params: Promise<{ id: string }> }

export async function PATCH(request: Request, context: Ctx) {
  try {
    const userId = await getUserId();
    const workspace = await getActiveWorkspace(userId);
    const { id } = await context.params;
    const parsed = updateGoalSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid", 400);

    const existing = await prisma.goal.findFirst({ where: { id, userId, workspaceId: workspace.id } });
    if (!existing) return jsonError("Goal not found", 404);

    const data: Record<string, unknown> = { ...parsed.data };
    if (parsed.data.startDate !== undefined) {
      data.startDate = parsed.data.startDate ? new Date(parsed.data.startDate) : null;
    }
    if (parsed.data.targetDate !== undefined) {
      data.targetDate = parsed.data.targetDate ? new Date(parsed.data.targetDate) : null;
    }

    const goal = await withPrismaRetry(() =>
      prisma.goal.update({
        where: { id },
        data,
        include: { milestones: true, _count: { select: { milestones: true } } },
      }),
    );
    return jsonOk({ goal: serializeGoal(goal) });
  } catch (error) {
    return handleRouteError(error, "[life/goals/id/patch]");
  }
}