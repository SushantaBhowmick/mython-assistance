import { getUserId } from "@/lib/auth/user";
import { handleRouteError } from "@/lib/api/handle-route-error";
import { jsonError, jsonOk } from "@/lib/api/response";
import { dailyReviewSchema } from "@/lib/life/schemas";
import { getActiveWorkspace } from "@/lib/life/workspace";
import { prisma, withPrismaRetry } from "@/lib/prisma/client";

export async function PUT(request: Request) {
  try {
    const userId = await getUserId();
    const workspace = await getActiveWorkspace(userId);
    const parsed = dailyReviewSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid", 400);

    const date = parsed.data.date ? new Date(parsed.data.date) : new Date();
    const review = await withPrismaRetry(() =>
      prisma.dailyReview.upsert({
        where: {
          workspaceId_date: { workspaceId: workspace.id, date },
        },
        create: {
          userId,
          workspaceId: workspace.id,
          date,
          plannedMinutes: parsed.data.plannedMinutes ?? null,
          actualMinutes: parsed.data.actualMinutes ?? null,
          winNote: parsed.data.winNote ?? null,
          missReason: parsed.data.missReason ?? null,
          moodRating: parsed.data.moodRating ?? null,
        },
        update: {
          plannedMinutes: parsed.data.plannedMinutes ?? null,
          actualMinutes: parsed.data.actualMinutes ?? null,
          winNote: parsed.data.winNote ?? null,
          missReason: parsed.data.missReason ?? null,
          moodRating: parsed.data.moodRating ?? null,
        },
      }),
    );

    return jsonOk({ review });
  } catch (error) {
    return handleRouteError(error, "[life/reviews/daily]");
  }
}