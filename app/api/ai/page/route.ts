import { getUserId } from "@/lib/auth/user";
import { handleRouteError } from "@/lib/api/handle-route-error";
import { jsonOk } from "@/lib/api/response";
import { getAiStatus } from "@/lib/ai";
import { LIST_LIMITS } from "@/lib/api/list-limits";
import { prisma, safePrismaRead } from "@/lib/prisma/client";

/** One round-trip for /ai (history + provider status). */
export async function GET() {
  try {
    const userId = await getUserId();

    const [{ data: rows, degraded }, status] = await Promise.all([
      safePrismaRead(
        () =>
          prisma.aiBrief.findMany({
            where: { userId },
            orderBy: { createdAt: "desc" },
            take: LIST_LIMITS.aiBriefs,
            select: { id: true, content: true, createdAt: true },
          }),
        [],
        "ai/page",
      ),
      Promise.resolve(getAiStatus()),
    ]);

    const briefs = rows.map((row, index) => ({
      id: row.id,
      createdAt: row.createdAt.toISOString(),
      content:
        index === 0
          ? row.content
          : (row.content.split("\n")[0]?.replace(/^#+\s*/, "").slice(0, 120) ?? "Brief"),
    }));

    return jsonOk({
      briefs,
      configured: Boolean(status.configured),
      degraded: degraded || undefined,
    });
  } catch (error) {
    return handleRouteError(error, "[ai/page]");
  }
}