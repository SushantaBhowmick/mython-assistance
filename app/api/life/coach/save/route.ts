import { getUserId } from "@/lib/auth/user";
import { handleRouteError } from "@/lib/api/handle-route-error";
import { jsonError, jsonOk } from "@/lib/api/response";
import { saveCoachSession } from "@/lib/life/coach";
import { coachSaveSchema } from "@/lib/life/schemas";
import { getActiveWorkspace } from "@/lib/life/workspace";

export async function POST(request: Request) {
  try {
    const userId = await getUserId();
    const workspace = await getActiveWorkspace(userId);
    const parsed = coachSaveSchema.safeParse(await request.json());
    if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Invalid", 400);

    const result = await saveCoachSession(userId, workspace.id, parsed.data);
    return jsonOk(result, 201);
  } catch (error) {
    return handleRouteError(error, "[life/coach/save]");
  }
}