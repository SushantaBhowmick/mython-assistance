import { getUserId } from "@/lib/auth/user";
import { handleRouteError } from "@/lib/api/handle-route-error";
import { jsonError, jsonOk } from "@/lib/api/response";
import { taskTimeEntrySchema } from "@/lib/life/schemas";
import { prisma, withPrismaRetry } from "@/lib/prisma/client";

export async function POST(request: Request) {
  try {
    const userId = await getUserId();
    const parsed = taskTimeEntrySchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid", 400);

    const task = await prisma.task.findFirst({
      where: { id: parsed.data.taskId, userId },
    });
    if (!task) return jsonError("Task not found", 404);

    const entry = await withPrismaRetry(() =>
      prisma.$transaction(async (tx) => {
        const created = await tx.taskTimeEntry.create({
          data: {
            userId,
            taskId: task.id,
            minutes: parsed.data.minutes,
            note: parsed.data.note ?? null,
            manual: parsed.data.manual ?? true,
          },
        });
        await tx.task.update({
          where: { id: task.id },
          data: { actualMinutes: (task.actualMinutes ?? 0) + parsed.data.minutes },
        });
        return created;
      }),
    );

    return jsonOk(
      {
        entry: {
          id: entry.id,
          minutes: entry.minutes,
          createdAt: entry.createdAt.toISOString(),
        },
      },
      201,
    );
  } catch (error) {
    return handleRouteError(error, "[life/tasks/time]");
  }
}