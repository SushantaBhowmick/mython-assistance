import "server-only";

/** Pull the first top-level JSON object with balanced braces (avoids greedy-regex truncation). */
export function extractFirstJsonObject(text: string): string | null {
  const start = text.indexOf("{");
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escape = false;

  for (let i = start; i < text.length; i++) {
    const c = text[i];
    if (inString) {
      if (escape) escape = false;
      else if (c === "\\") escape = true;
      else if (c === '"') inString = false;
      continue;
    }
    if (c === '"') {
      inString = true;
      continue;
    }
    if (c === "{") depth++;
    else if (c === "}") {
      depth--;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
}

/** Light repairs for common LLM JSON mistakes (no full parser). */
export function repairLlmJson(json: string): string {
  let s = json.trim();
  s = s.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
  s = s.replace(/[\u201C\u201D]/g, '"');
  s = s.replace(/,\s*([}\]])/g, "$1");
  // Remove // line comments outside strings is risky; skip.

  return s;
}

export function parseJsonFromLlm(text: string): unknown {
  const candidates: string[] = [];
  const balanced = extractFirstJsonObject(text);
  if (balanced) candidates.push(balanced);
  const greedy = text.match(/\{[\s\S]*\}/)?.[0];
  if (greedy && greedy !== balanced) candidates.push(greedy);

  let lastError: Error | undefined;
  for (const raw of candidates) {
    for (const variant of [raw, repairLlmJson(raw)]) {
      try {
        return JSON.parse(variant);
      } catch (e) {
        lastError = e instanceof Error ? e : new Error("Invalid JSON");
      }
    }
  }

  throw lastError ?? new Error("AI did not return JSON");
}