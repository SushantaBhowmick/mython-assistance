import { getUserId } from "@/lib/auth/user";
import { handleRouteError } from "@/lib/api/handle-route-error";
import { jsonError, jsonOk } from "@/lib/api/response";
import { getActiveWorkspace } from "@/lib/life/workspace";
import { prisma, withPrismaRetry } from "@/lib/prisma/client";
import { z } from "zod";

const schema = z.object({
  title: z.string().min(1).max(200),
  platform: z.string().max(80).optional().nullable(),
  topic: z.string().max(120).optional().nullable(),
  difficulty: z.string().max(40).optional().nullable(),
  result: z.string().max(80).optional().nullable(),
  notes: z.string().max(5000).optional().nullable(),
});

export async function GET() {
  try {
    const userId = await getUserId();
    const workspace = await getActiveWorkspace(userId);
    const rows = await prisma.problemAttempt.findMany({
      where: { userId, workspaceId: workspace.id },
      orderBy: { attemptedAt: "desc" },
      take: 50,
    });
    return jsonOk({ attempts: rows });
  } catch (error) {
    return handleRouteError(error, "[life/problems/get]");
  }
}

export async function POST(request: Request) {
  try {
    const userId = await getUserId();
    const workspace = await getActiveWorkspace(userId);
    const parsed = schema.safeParse(await request.json());
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid", 400);

    const attempt = await withPrismaRetry(() =>
      prisma.problemAttempt.create({
        data: {
          userId,
          workspaceId: workspace.id,
          title: parsed.data.title,
          platform: parsed.data.platform ?? null,
          topic: parsed.data.topic ?? null,
          difficulty: parsed.data.difficulty ?? null,
          result: parsed.data.result ?? null,
          notes: parsed.data.notes ?? null,
        },
      }),
    );
    return jsonOk({ attempt }, 201);
  } catch (error) {
    return handleRouteError(error, "[life/problems/post]");
  }
}