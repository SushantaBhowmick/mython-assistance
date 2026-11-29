import { getUserId } from "@/lib/auth/user";
import { handleRouteError } from "@/lib/api/handle-route-error";
import { jsonError, jsonOk } from "@/lib/api/response";
import { createWorkspaceSchema } from "@/lib/life/schemas";
import { serializeWorkspace } from "@/lib/life/serialize";
import {
  createWorkspace,
  ensureDefaultWorkspace,
  getActiveWorkspace,
  listWorkspaces,
  setActiveWorkspace,
} from "@/lib/life/workspace";

export async function GET() {
  try {
    const userId = await getUserId();
    const [workspaces, active] = await Promise.all([
      listWorkspaces(userId),
      getActiveWorkspace(userId),
    ]);
    return jsonOk({
      workspaces: workspaces.map(serializeWorkspace),
      activeWorkspaceId: active.id,
    });
  } catch (error) {
    return handleRouteError(error, "[life/workspaces/get]");
  }
}

export async function POST(request: Request) {
  try {
    const userId = await getUserId();
    const body = await request.json();
    const parsed = createWorkspaceSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(parsed.error.issues[0]?.message ?? "Invalid input", 400);
    }

    await ensureDefaultWorkspace(userId);
    const workspace = await createWorkspace(userId, parsed.data.name, parsed.data.timezone);
    if (body.setActive) await setActiveWorkspace(userId, workspace.id);

    return jsonOk({ workspace: serializeWorkspace(workspace) }, 201);
  } catch (error) {
    return handleRouteError(error, "[life/workspaces/post]");
  }
}