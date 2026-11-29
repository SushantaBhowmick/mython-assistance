import { getUserId } from "@/lib/auth/user";
import { handleRouteError } from "@/lib/api/handle-route-error";
import { jsonOk } from "@/lib/api/response";
import { syncCalendarBusyBlocks } from "@/lib/life/calendar-sync";

export async function POST() {
  try {
    const userId = await getUserId();
    const result = await syncCalendarBusyBlocks(userId);
    return jsonOk(result);
  } catch (error) {
    return handleRouteError(error, "[life/calendar/sync]");
  }
}