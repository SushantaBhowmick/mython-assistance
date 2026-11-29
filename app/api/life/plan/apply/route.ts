import { getUserId } from "@/lib/auth/user";
import { handleRouteError } from "@/lib/api/handle-route-error";
import { jsonError, jsonOk } from "@/lib/api/response";
import { planIngestPreviewSchema } from "@/lib/life/schemas";
import { applyPlanPreview } from "@/lib/life/plan-apply";
import { getActiveWorkspace } from "@/lib/life/workspace";
import { prisma, withPrismaRetry } from "@/lib/prisma/client";

export async function POST(request: Request) {
  try {
    const userId = await getUserId();
    const workspace = await getActiveWorkspace(userId);
    const body = await request.json();
    const parsed = planIngestPreviewSchema.safeParse(body.preview);
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid preview", 400);

    const kind =
      body.kind === "ROUTINE" || body.kind === "STUDY" || body.kind === "COMBINED"
        ? body.kind
        : "COMBINED";

    await applyPlanPreview(userId, workspace.id, parsed.data, kind);

    if (body.planId) {
      await withPrismaRetry(() =>
        prisma.planDocument.updateMany({
          where: { id: body.planId, userId },
          data: { status: "APPLIED" },
        }),
      );
    }

    return jsonOk({ applied: true });
  } catch (error) {
    return handleRouteError(error, "[life/plan/apply]");
  }
}