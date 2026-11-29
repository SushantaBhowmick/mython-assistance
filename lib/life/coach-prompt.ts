import "server-only";

import type { CoachContext } from "@/lib/life/coach";

export type CoachMode = "plan" | "conversation" | "practice";

function formatRules(mode: CoachMode, channel: "text" | "voice"): string {
  const layout = `
DISPLAY FORMAT (mandatory — user reads this in a chat UI):
- Put a short headline on its own first line (plain text, no #).
- Blank line, then sections with ## headings.
- Use numbered lists for time-boxed steps; use "-" sub-bullets (one idea per line).
- Never put multiple numbered items on one line. Never use "•" — use "-".
- Keep total under ~220 words unless user asked for depth.
`;

  if (mode === "plan") {
    return `${layout}
For study / schedule questions use exactly:
## Tonight (X min total)
1. **Topic** — N min
   - One concrete action
   - Second action if needed
## If you only do one thing
- Single fallback task
## Check-in
- One short question for the user`;
  }

  if (mode === "practice") {
    return `${layout}
User is practicing an explanation or answer. Use:
## What works
- 2-4 bullets
## Quick corrections (only if needed)
- "Fix:" then the mistake and the right idea (kind tone, no dunking)
## Stronger version
- One improved sentence they could say aloud
## Your turn
- One follow-up question`;
  }

  return `${layout}
Human-to-human coach (warm, direct). Use:
## Reply
- 2-3 short paragraphs (2 sentences each max)
## If something was wrong
- "Quick correction:" then plain-language fix
## Ask back
- One natural question to keep the dialogue going`;
}

function channelNote(channel: "text" | "voice"): string {
  if (channel === "voice") {
    return `User may have spoken via mic. Prefer short spoken rhythm; avoid long lists (max 3 numbered steps).`;
  }
  return `User is typing. Lists and structure are welcome.`;
}

export function buildCoachPrompt(
  context: CoachContext,
  history: { role: string; content: string }[],
  mode: CoachMode,
  channel: "text" | "voice",
): string {
  const modeLine =
    mode === "plan"
      ? "Focus: what to do in the next study block using their real schedule and milestones."
      : mode === "practice"
        ? "Focus: review their explanation like an interviewer; correct errors honestly and kindly."
        : "Focus: dialogue — sound like a supportive senior peer, not a textbook.";

  return `You are the user's study and communication coach (full-stack, DSA, JS/TS, system design, English communication).
${modeLine}
${channelNote(channel)}
Do not shame. Be specific. Use their context — don't invent goals they don't have.

${formatRules(mode, channel)}

Live context JSON:
${JSON.stringify(context, null, 2)}

Conversation:
${history.map((m) => `${m.role}: ${m.content}`).join("\n")}

Reply as ASSISTANT only (markdown formatted as above).`;
}