import { getUserId } from "@/lib/auth/user";
import { handleRouteError } from "@/lib/api/handle-route-error";
import { jsonOk } from "@/lib/api/response";
import { getActiveWorkspace } from "@/lib/life/workspace";
import { prisma } from "@/lib/prisma/client";

export async function GET() {
  try {
    const userId = await getUserId();
    const workspace = await getActiveWorkspace(userId);

    const docs = await prisma.planDocument.findMany({
      where: { userId, workspaceId: workspace.id },
      include: {
        versions: {
          orderBy: { version: "desc" },
          take: 3,
          select: {
            id: true,
            version: true,
            sourceType: true,
            createdAt: true,
            storagePath: true,
            rawText: true,
            parsedPreview: true,
          },
        },
      },
      orderBy: { kind: "asc" },
    });

    return jsonOk({
      documents: docs.map((d) => ({
        id: d.id,
        kind: d.kind,
        title: d.title,
        status: d.status,
        updatedAt: d.updatedAt.toISOString(),
        versions: d.versions.map((v) => ({
          id: v.id,
          version: v.version,
          sourceType: v.sourceType,
          createdAt: v.createdAt.toISOString(),
          storagePath: v.storagePath,
          excerpt: v.rawText.slice(0, 400),
          charCount: v.rawText.length,
          parsedPreview: v.parsedPreview,
        })),
      })),
    });
  } catch (error) {
    return handleRouteError(error, "[life/plan/documents]");
  }
}