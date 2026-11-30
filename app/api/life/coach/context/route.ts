import { getUserId } from "@/lib/auth/user";
import { handleRouteError } from "@/lib/api/handle-route-error";
import { jsonOk } from "@/lib/api/response";
import { buildCoachContext, coachContextSummaryLine } from "@/lib/life/coach";
import { getActiveWorkspace } from "@/lib/life/workspace";

export async function GET() {
  try {
    const userId = await getUserId();
    const workspace = await getActiveWorkspace(userId);
    const context = await buildCoachContext(userId, workspace.id);
    return jsonOk({
      context,
      summary: coachContextSummaryLine(context),
    });
  } catch (error) {
    return handleRouteError(error, "[life/coach/context]");
  }
}