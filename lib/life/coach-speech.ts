import "server-only";

import type { CoachMode } from "@/lib/life/coach-prompt";

/** Fix common model glitch: one long line with `1.` and `•` but no breaks */
export function normalizeCoachMarkdown(text: string): string {
  let t = text.trim();
  t = t.replace(/\r\n/g, "\n");
  t = t.replace(/([^\n])\s+(\d+)\.\s+/g, "$1\n\n$2. ");
  t = t.replace(/\s+•\s+/g, "\n   - ");
  t = t.replace(/([^\n])\s+(#{1,3}\s)/g, "$1\n\n$2");
  t = t.replace(/\n{3,}/g, "\n\n");
  return t;
}

export function stripMarkdownForSpeech(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, " code snippet ")
    .replace(/`[^`]+`/g, " ")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*[-*]\s+/gm, "")
    .replace(/^\s*\d+\.\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();
}

function extractSection(markdown: string, heading: string): string {
  const re = new RegExp(
    `##\\s*${heading.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[^\\n]*\\n([\\s\\S]*?)(?=\\n##\\s|$)`,
    "i",
  );
  const match = markdown.match(re);
  return match?.[1]?.trim() ?? "";
}

const TTS_SPLIT = "\n---\n";

/**
 * Plain text for browser TTS. Uses `---` between main body and closing question
 * so the client can pause before the ask-back line.
 */
export function speakTextFromCoachReply(markdown: string, mode: CoachMode = "conversation"): string {
  let main = "";
  let tail = "";

  if (mode === "conversation") {
    main = extractSection(markdown, "Reply");
    tail = extractSection(markdown, "Ask back");
    if (!main) {
      const correction = extractSection(markdown, "If something was wrong");
      main = [main, correction].filter(Boolean).join(" ");
    }
  } else if (mode === "practice") {
    const works = extractSection(markdown, "What works");
    const stronger = extractSection(markdown, "Stronger version");
    const corrections = extractSection(markdown, "Quick corrections");
    main = [works, corrections, stronger].filter(Boolean).join(" ");
    tail = extractSection(markdown, "Your turn");
  } else {
    main = extractSection(markdown, "Tonight") || extractSection(markdown, "If you only do one thing");
    tail = extractSection(markdown, "Check-in");
  }

  const mainPlain = stripMarkdownForSpeech(main || markdown).slice(0, 480);
  const tailPlain = stripMarkdownForSpeech(tail).slice(0, 220);

  if (!mainPlain && !tailPlain) {
    const plain = stripMarkdownForSpeech(markdown);
    const sentences = plain.match(/[^.!?]+[.!?]+/g) ?? [plain];
    return sentences.slice(0, 5).join(" ").slice(0, 600);
  }

  if (tailPlain) {
    return `${mainPlain}${TTS_SPLIT}${tailPlain}`;
  }
  return mainPlain.slice(0, 600);
}