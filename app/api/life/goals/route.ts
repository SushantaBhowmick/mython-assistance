import { getUserId } from "@/lib/auth/user";
import { handleRouteError } from "@/lib/api/handle-route-error";
import { jsonError, jsonOk } from "@/lib/api/response";
import { createGoalSchema } from "@/lib/life/schemas";
import { serializeGoal } from "@/lib/life/serialize";
import { getActiveWorkspace } from "@/lib/life/workspace";
import { prisma, withPrismaRetry } from "@/lib/prisma/client";

export async function GET() {
  try {
    const userId = await getUserId();
    const workspace = await getActiveWorkspace(userId);
    const goals = await prisma.goal.findMany({
      where: { userId, workspaceId: workspace.id, status: { not: "ARCHIVED" } },
      include: { milestones: { orderBy: { position: "asc" } }, _count: { select: { milestones: true } } },
      orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
    });
    return jsonOk({ goals: goals.map(serializeGoal) });
  } catch (error) {
    return handleRouteError(error, "[life/goals/get]");
  }
}

export async function POST(request: Request) {
  try {
    const userId = await getUserId();
    const workspace = await getActiveWorkspace(userId);
    const parsed = createGoalSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid", 400);

    const goal = await withPrismaRetry(() =>
      prisma.goal.create({
        data: {
          userId,
          workspaceId: workspace.id,
          lifeAreaId: parsed.data.lifeAreaId ?? null,
          title: parsed.data.title,
          description: parsed.data.description ?? null,
          whyItMatters: parsed.data.whyItMatters ?? null,
          status: parsed.data.status ?? "ACTIVE",
          priority: parsed.data.priority ?? "MEDIUM",
          measurementType: parsed.data.measurementType ?? "MILESTONE",
          targetValue: parsed.data.targetValue ?? null,
          currentValue: parsed.data.currentValue ?? null,
          unit: parsed.data.unit ?? null,
          startDate: parsed.data.startDate ? new Date(parsed.data.startDate) : null,
          targetDate: parsed.data.targetDate ? new Date(parsed.data.targetDate) : null,
        },
        include: { milestones: true },
      }),
    );
    return jsonOk({ goal: serializeGoal(goal) }, 201);
  } catch (error) {
    return handleRouteError(error, "[life/goals/post]");
  }
}