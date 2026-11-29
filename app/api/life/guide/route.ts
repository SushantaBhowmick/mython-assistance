import { readFile } from "fs/promises";
import path from "path";

import { handleRouteError } from "@/lib/api/handle-route-error";
import { jsonOk } from "@/lib/api/response";

export async function GET() {
  try {
    const file = path.join(process.cwd(), "docs", "v2", "life-os-guide.md");
    const markdown = await readFile(file, "utf8");
    return jsonOk({ markdown, updatedHint: "docs/v2/life-os-guide.md" });
  } catch (error) {
    return handleRouteError(error, "[life/guide]");
  }
}