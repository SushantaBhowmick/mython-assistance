import { getUserId } from "@/lib/auth/user";
import { handleRouteError } from "@/lib/api/handle-route-error";
import { jsonError, jsonOk } from "@/lib/api/response";
import { lifePreferencesSchema } from "@/lib/life/schemas";
import { prisma, withPrismaRetry } from "@/lib/prisma/client";

export async function GET() {
  try {
    const userId = await getUserId();
    const prefs = await prisma.userLifePreferences.upsert({
      where: { userId },
      create: { userId },
      update: {},
    });
    return jsonOk({ preferences: prefs });
  } catch (error) {
    return handleRouteError(error, "[life/preferences/get]");
  }
}

export async function PUT(request: Request) {
  try {
    const userId = await getUserId();
    const parsed = lifePreferencesSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid", 400);

    const prefs = await withPrismaRetry(() =>
      prisma.userLifePreferences.upsert({
        where: { userId },
        create: { userId, ...parsed.data },
        update: parsed.data,
      }),
    );
    return jsonOk({ preferences: prefs });
  } catch (error) {
    return handleRouteError(error, "[life/preferences/put]");
  }
}