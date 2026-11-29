import { getUserId } from "@/lib/auth/user";
import { handleRouteError } from "@/lib/api/handle-route-error";
import { jsonError, jsonOk } from "@/lib/api/response";
import { serializeWorkspace } from "@/lib/life/serialize";
import { getActiveWorkspace, setActiveWorkspace } from "@/lib/life/workspace";

export async function GET() {
  try {
    const userId = await getUserId();
    const ws = await getActiveWorkspace(userId);
    return jsonOk({ workspace: serializeWorkspace(ws) });
  } catch (error) {
    return handleRouteError(error, "[life/workspaces/active/get]");
  }
}

export async function PUT(request: Request) {
  try {
    const userId = await getUserId();
    const body = (await request.json()) as { workspaceId?: string };
    if (!body.workspaceId) return jsonError("workspaceId required", 400);
    const ws = await setActiveWorkspace(userId, body.workspaceId);
    return jsonOk({ workspace: serializeWorkspace(ws) });
  } catch (error) {
    return handleRouteError(error, "[life/workspaces/active/put]");
  }
}