import { getUserId } from "@/lib/auth/user";
import { handleRouteError } from "@/lib/api/handle-route-error";
import { jsonError, jsonOk } from "@/lib/api/response";
import { isAiConfigured } from "@/lib/ai";
import {
  extractTextFromUpload,
  parsePlanWithAi,
  type PlanIngestFocus,
} from "@/lib/life/plan-ingest";
import { getActiveWorkspace } from "@/lib/life/workspace";
import { prisma, withPrismaRetry } from "@/lib/prisma/client";
import type { PlanDocumentKind } from "@prisma/client";

function parseKind(raw: string | null | undefined): PlanDocumentKind {
  const v = raw?.toUpperCase();
  if (v === "ROUTINE" || v === "STUDY" || v === "COMBINED") return v;
  return "COMBINED";
}

const DEFAULT_TITLES: Record<PlanDocumentKind, string> = {
  ROUTINE: "Daily routine",
  STUDY: "Study roadmap",
  COMBINED: "Life plan",
};

export async function POST(request: Request) {
  try {
    const userId = await getUserId();
    const workspace = await getActiveWorkspace(userId);
    const contentType = request.headers.get("content-type") ?? "";

    let rawText = "";
    let sourceType = "text";
    let title = DEFAULT_TITLES.COMBINED;
    let filename: string | undefined;
    let kind: PlanDocumentKind = "COMBINED";

    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("file");
      const text = form.get("text");
      kind = parseKind(String(form.get("kind") ?? "COMBINED"));
      title = String(form.get("title") ?? DEFAULT_TITLES[kind]);
      if (typeof text === "string" && text.trim()) {
        rawText = text.trim();
        sourceType = "text";
      } else if (file instanceof File) {
        const buffer = Buffer.from(await file.arrayBuffer());
        filename = file.name;
        rawText = await extractTextFromUpload(buffer, file.type, file.name);
        if (rawText.length < 20) {
          return jsonError(
            "Could not extract enough text from this file. Use a text-based PDF, .docx, or paste content.",
            400,
          );
        }
        const lower = file.name.toLowerCase();
        sourceType = lower.endsWith(".pdf") ? "pdf" : lower.endsWith(".docx") ? "docx" : "file";
      } else {
        return jsonError("Provide file or text", 400);
      }
    } else {
      const body = (await request.json()) as {
        text?: string;
        title?: string;
        kind?: PlanIngestFocus;
      };
      if (!body.text?.trim()) return jsonError("text required", 400);
      rawText = body.text.trim();
      kind = parseKind(body.kind);
      title = body.title ?? DEFAULT_TITLES[kind];
    }

    if (!isAiConfigured()) {
      return jsonError("AI not configured", 503);
    }

    const preview = await parsePlanWithAi(rawText, userId, kind as PlanIngestFocus);

    const doc = await withPrismaRetry(async () => {
      const replaceable = kind === "ROUTINE" || kind === "COMBINED";
      const existing =
        replaceable &&
        (await prisma.planDocument.findFirst({
          where: { workspaceId: workspace.id, kind },
        }));
      const plan = existing
        ? await prisma.planDocument.update({
            where: { id: existing.id },
            data: { title, status: "PARSED" },
          })
        : await prisma.planDocument.create({
            data: {
              userId,
              workspaceId: workspace.id,
              kind,
              title,
              status: "PARSED",
            },
          });
      const lastVersion = await prisma.planDocumentVersion.findFirst({
        where: { planDocumentId: plan.id },
        orderBy: { version: "desc" },
      });
      const version = (lastVersion?.version ?? 0) + 1;
      await prisma.planDocumentVersion.create({
        data: {
          userId,
          planDocumentId: plan.id,
          version,
          sourceType,
          rawText,
          parsedPreview: preview,
          storagePath: filename ?? null,
        },
      });
      return { planId: plan.id, version, kind };
    });

    return jsonOk({ ...doc, preview });
  } catch (error) {
    return handleRouteError(error, "[life/plan/ingest]");
  }
}