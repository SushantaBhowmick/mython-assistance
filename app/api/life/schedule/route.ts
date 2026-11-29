import { getUserId } from "@/lib/auth/user";
import { handleRouteError } from "@/lib/api/handle-route-error";
import { jsonError, jsonOk } from "@/lib/api/response";
import { updateScheduleProfileSchema } from "@/lib/life/schemas";
import { serializeScheduleProfile } from "@/lib/life/serialize";
import { getActiveWorkspace } from "@/lib/life/workspace";
import { prisma, withPrismaRetry } from "@/lib/prisma/client";

export async function GET(request: Request) {
  try {
    const userId = await getUserId();
    const workspace = await getActiveWorkspace(userId);
    const mode = new URL(request.url).searchParams.get("mode") === "ACTUAL" ? "ACTUAL" : "TARGET";

    const profile = await prisma.userScheduleProfile.findFirst({
      where: { workspaceId: workspace.id, mode, label: "default" },
    });

    return jsonOk({
      profile: profile ? serializeScheduleProfile(profile) : null,
      workspaceId: workspace.id,
    });
  } catch (error) {
    return handleRouteError(error, "[life/schedule/get]");
  }
}

export async function PUT(request: Request) {
  try {
    const userId = await getUserId();
    const workspace = await getActiveWorkspace(userId);
    const body = await request.json();
    const parsed = updateScheduleProfileSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message ?? "Invalid input", 400);
    }

    const profile = await withPrismaRetry(() =>
      prisma.userScheduleProfile.upsert({
        where: {
          workspaceId_mode_label: {
            workspaceId: workspace.id,
            mode: parsed.data.mode,
            label: "default",
          },
        },
        create: {
          userId,
          workspaceId: workspace.id,
          mode: parsed.data.mode,
          label: "default",
          timezone: parsed.data.timezone ?? workspace.timezone,
          workdays: parsed.data.workdays ?? [1, 2, 3, 4, 5],
          blocks: parsed.data.blocks,
        },
        update: {
          timezone: parsed.data.timezone ?? workspace.timezone,
          workdays: parsed.data.workdays,
          blocks: parsed.data.blocks,
        },
      }),
    );

    return jsonOk({ profile: serializeScheduleProfile(profile) });
  } catch (error) {
    return handleRouteError(error, "[life/schedule/put]");
  }
}