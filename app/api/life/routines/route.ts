import { getUserId } from "@/lib/auth/user";
import { handleRouteError } from "@/lib/api/handle-route-error";
import { jsonError, jsonOk } from "@/lib/api/response";
import { createRoutineSchema, routineLogSchema } from "@/lib/life/schemas";
import { serializeRoutine } from "@/lib/life/serialize";
import { getActiveWorkspace } from "@/lib/life/workspace";
import { prisma, withPrismaRetry } from "@/lib/prisma/client";

export async function GET() {
  try {
    const userId = await getUserId();
    const workspace = await getActiveWorkspace(userId);
    const today = new Date();
    const routines = await prisma.routine.findMany({
      where: { userId, workspaceId: workspace.id, active: true },
      include: {
        logs: {
          where: { date: { gte: new Date(today.toISOString().slice(0, 10)) } },
          take: 3,
        },
      },
      orderBy: { title: "asc" },
    });
    return jsonOk({ routines: routines.map(serializeRoutine) });
  } catch (error) {
    return handleRouteError(error, "[life/routines/get]");
  }
}

export async function POST(request: Request) {
  try {
    const userId = await getUserId();
    const workspace = await getActiveWorkspace(userId);
    const parsed = createRoutineSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid", 400);

    const routine = await withPrismaRetry(() =>
      prisma.routine.create({
        data: {
          userId,
          workspaceId: workspace.id,
          title: parsed.data.title,
          description: parsed.data.description ?? null,
          frequency: parsed.data.frequency ?? "DAILY",
          weekdays: parsed.data.weekdays ?? [],
          weeklyTargetCount: parsed.data.weeklyTargetCount ?? null,
          targetMinutes: parsed.data.targetMinutes ?? null,
        },
      }),
    );
    return jsonOk({ routine: serializeRoutine(routine) }, 201);
  } catch (error) {
    return handleRouteError(error, "[life/routines/post]");
  }
}

export async function PUT(request: Request) {
  try {
    const userId = await getUserId();
    const parsed = routineLogSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid", 400);

    const routine = await prisma.routine.findFirst({
      where: { id: parsed.data.routineId, userId },
    });
    if (!routine) return jsonError("Routine not found", 404);

    const log = await withPrismaRetry(() =>
      prisma.routineLog.upsert({
        where: {
          routineId_date: {
            routineId: routine.id,
            date: new Date(parsed.data.date),
          },
        },
        create: {
          userId,
          routineId: routine.id,
          date: new Date(parsed.data.date),
          completed: parsed.data.completed ?? true,
          minutes: parsed.data.minutes ?? null,
          note: parsed.data.note ?? null,
        },
        update: {
          completed: parsed.data.completed ?? true,
          minutes: parsed.data.minutes ?? null,
          note: parsed.data.note ?? null,
        },
      }),
    );
    return jsonOk({ log: { id: log.id, completed: log.completed } });
  } catch (error) {
    return handleRouteError(error, "[life/routines/log]");
  }
}