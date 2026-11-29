import { getUserId } from "@/lib/auth/user";
import { handleRouteError } from "@/lib/api/handle-route-error";
import { jsonOk } from "@/lib/api/response";
import { getAiStatus } from "@/lib/ai";

export async function GET() {
  try {
    await getUserId();
    return jsonOk(getAiStatus());
  } catch (error) {
    return handleRouteError(error, "[ai/status]");
  }
}