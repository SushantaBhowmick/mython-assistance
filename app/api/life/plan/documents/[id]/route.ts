import { getUserId } from "@/lib/auth/user";
import { handleRouteError } from "@/lib/api/handle-route-error";
import { jsonError, jsonOk } from "@/lib/api/response";
import { wipeAppliedForKind } from "@/lib/life/plan-document-delete";
import { prisma, withPrismaRetry } from "@/lib/prisma/client";
import { z } from "zod";

const deleteSchema = z.object({
  wipeApplied: z.boolean().optional(),
});

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const userId = await getUserId();
    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const parsed = deleteSchema.safeParse(body);

    const doc = await prisma.planDocument.findFirst({
      where: { id, userId },
    });
    if (!doc) return jsonError("Document not found", 404);

    if (parsed.success && parsed.data.wipeApplied) {
      await wipeAppliedForKind(userId, doc.workspaceId, doc.kind);
    }

    await withPrismaRetry(() =>
      prisma.planDocument.delete({
        where: { id: doc.id },
      }),
    );

    return jsonOk({ deleted: true, kind: doc.kind, wipedApplied: parsed.data?.wipeApplied ?? false });
  } catch (error) {
    return handleRouteError(error, "[life/plan/documents/delete]");
  }
}