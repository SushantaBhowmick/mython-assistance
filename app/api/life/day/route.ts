import { getUserId } from "@/lib/auth/user";
import { handleRouteError } from "@/lib/api/handle-route-error";
import { jsonOk } from "@/lib/api/response";
import { loadTodayCapacity } from "@/lib/life/capacity";
import { detectScheduleConflicts } from "@/lib/life/calendar-sync";
import { getActiveWorkspace } from "@/lib/life/workspace";

export async function GET() {
  try {
    const userId = await getUserId();
    const workspace = await getActiveWorkspace(userId);
    const [capacity, conflicts] = await Promise.all([
      loadTodayCapacity(userId, workspace.id),
      detectScheduleConflicts(userId, workspace.id),
    ]);
    return jsonOk({ workspaceId: workspace.id, capacity, conflicts });
  } catch (error) {
    return handleRouteError(error, "[life/day]");
  }
}