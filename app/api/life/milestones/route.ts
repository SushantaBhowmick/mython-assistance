import { getUserId } from "@/lib/auth/user";
import { handleRouteError } from "@/lib/api/handle-route-error";
import { jsonError, jsonOk } from "@/lib/api/response";
import { createMilestoneSchema } from "@/lib/life/schemas";
import { serializeMilestone } from "@/lib/life/serialize";
import { prisma, withPrismaRetry } from "@/lib/prisma/client";

export async function POST(request: Request) {
  try {
    const userId = await getUserId();
    const parsed = createMilestoneSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid", 400);

    const goal = await prisma.goal.findFirst({
      where: { id: parsed.data.goalId, userId },
    });
    if (!goal) return jsonError("Goal not found", 404);

    const milestone = await withPrismaRetry(() =>
      prisma.milestone.create({
        data: {
          userId,
          goalId: goal.id,
          title: parsed.data.title,
          description: parsed.data.description ?? null,
          status: parsed.data.status ?? "PENDING",
          dueAt: parsed.data.dueAt ? new Date(parsed.data.dueAt) : null,
        },
      }),
    );

    return jsonOk({ milestone: serializeMilestone(milestone) }, 201);
  } catch (error) {
    return handleRouteError(error, "[life/milestones/post]");
  }
}