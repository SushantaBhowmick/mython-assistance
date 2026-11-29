import "server-only";

import mammoth from "mammoth";
import { z } from "zod";

import { aiGenerate, isAiConfigured } from "@/lib/ai";
import { extractPdfText } from "@/lib/life/pdf-text";
import {
  extractFirstJsonObject,
  parseJsonFromLlm,
  repairLlmJson,
} from "@/lib/life/parse-llm-json";
import { planIngestPreviewSchema } from "@/lib/life/schemas";

export async function extractTextFromUpload(
  buffer: Buffer,
  mimeType: string,
  filename: string,
): Promise<string> {
  const lower = filename.toLowerCase();
  if (
    mimeType.includes("wordprocessingml") ||
    lower.endsWith(".docx") ||
    mimeType === "application/msword"
  ) {
    const result = await mammoth.extractRawText({ buffer });
    return result.value.trim();
  }
  if (mimeType.startsWith("text/") || lower.endsWith(".txt") || lower.endsWith(".md")) {
    return buffer.toString("utf8").trim();
  }
  if (lower.endsWith(".pdf") || mimeType === "application/pdf") {
    return extractPdfText(buffer);
  }
  throw new Error("Unsupported file type. Use .pdf, .docx, .txt, .md, or paste text.");
}

const PLAN_SCHEMA_HINT = `{
  "scheduleBlocks": [{ "label": "string", "start": "HH:MM", "end": "HH:MM", "kind": "work|commute|gym|meal|sleep|learning|personal|unavailable", "days": [0,1,2] }],
  "lifeAreas": [{ "name": "string" }],
  "goals": [{ "title": "string", "description": "string", "priority": "LOW|MEDIUM|HIGH", "milestones": [{ "title": "string", "dueInDays": 30 }] }],
  "learningTopics": ["string"],
  "routines": [{ "title": "string", "frequency": "DAILY|WEEKDAYS|WEEKLY|CUSTOM", "weekdays": [1,2,3,4,5] }]
}`;

function coercePreview(data: unknown) {
  const parsed = planIngestPreviewSchema.safeParse(data);
  if (parsed.success) return parsed.data;

  const partial = data as Record<string, unknown>;
  const safe = {
    scheduleBlocks: Array.isArray(partial.scheduleBlocks) ? partial.scheduleBlocks : [],
    lifeAreas: Array.isArray(partial.lifeAreas) ? partial.lifeAreas : [],
    goals: Array.isArray(partial.goals) ? partial.goals : [],
    learningTopics: Array.isArray(partial.learningTopics)
      ? partial.learningTopics.filter((t): t is string => typeof t === "string")
      : [],
    routines: Array.isArray(partial.routines) ? partial.routines : [],
  };
  return planIngestPreviewSchema.parse(safe);
}

async function parsePlanJsonWithRepair(aiText: string, userId: string): Promise<unknown> {
  try {
    return parseJsonFromLlm(aiText);
  } catch {
    const snippet = extractFirstJsonObject(aiText) ?? aiText;
    const repairResult = await aiGenerate({
      taskType: "plan-ingest-repair",
      userId,
      temperature: 0,
      maxTokens: 4096,
      prompt: `Output ONLY valid JSON. Fix syntax errors (trailing commas, missing brackets, unescaped quotes). No markdown.

Required shape:
${PLAN_SCHEMA_HINT}

Broken or partial JSON to fix:
${repairLlmJson(snippet).slice(0, 14000)}`,
    });
    return parseJsonFromLlm(repairResult.text);
  }
}

export type PlanIngestFocus = "ROUTINE" | "STUDY" | "COMBINED";

export async function parsePlanWithAi(
  rawText: string,
  userId: string,
  focus: PlanIngestFocus = "COMBINED",
) {
  if (!isAiConfigured()) {
    throw new Error("AI is not configured");
  }

  if (!rawText.trim()) {
    throw new Error("Document has no extractable text");
  }

  const focusLine =
    focus === "ROUTINE"
      ? "This is a DAILY/WEEKLY ROUTINE doc. Return mainly scheduleBlocks and routines. Omit long-term goals unless they appear as fixed habits."
      : focus === "STUDY"
        ? "This is a STUDY ROADMAP doc. Return mainly goals, milestones, learningTopics, lifeAreas. You may include short learning time blocks if the doc defines study windows."
        : "This may include both routine and study content. Return all relevant sections.";

  const prompt = `You are a life-plan parser. Extract a structured JSON object from the user's plan text.

${focusLine}

CRITICAL: Return ONLY valid JSON. No markdown fences. No comments. No trailing commas.

Schema:
${PLAN_SCHEMA_HINT}

Only include near-term milestones (next 90 days). Do not invent salary numbers.
Keep arrays reasonably small (max ~15 blocks, ~10 goals).

Plan text:
${rawText.slice(0, 14000)}`;

  const result = await aiGenerate({
    taskType: "plan-ingest",
    userId,
    prompt,
    temperature: 0.1,
    maxTokens: 4096,
  });

  let data: unknown;
  try {
    data = await parsePlanJsonWithRepair(result.text, userId);
  } catch {
    throw new Error(
      "AI returned malformed JSON. Try .docx instead of PDF, paste a shorter excerpt, or split routine vs study into two uploads.",
    );
  }

  try {
    return coercePreview(data);
  } catch (err) {
    if (err instanceof z.ZodError) {
      throw new Error(
        `Plan structure was invalid: ${err.issues[0]?.message ?? "validation failed"}`,
      );
    }
    throw err;
  }
}