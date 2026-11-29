import "server-only";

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

export function speakTextFromCoachReply(markdown: string): string {
  const plain = stripMarkdownForSpeech(markdown);
  const sentences = plain.match(/[^.!?]+[.!?]+/g) ?? [plain];
  return sentences.slice(0, 5).join(" ").slice(0, 600);
}