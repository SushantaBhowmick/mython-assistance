import "server-only";

import type { AiMessage } from "@/lib/ai/types";
import type { CoachContext, CoachTurn } from "@/lib/life/coach";

export type CoachMode = "plan" | "conversation" | "practice";

const MAX_TURNS = 16;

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
    return `User may have spoken via mic. Prefer short spoken rhythm; avoid short lists (max 3 numbered steps).`;
  }
  return `User is typing. Lists and structure are welcome.`;
}

function compressOlderTurns(dropped: CoachTurn[]): string {
  if (dropped.length === 0) return "";
  const lines = dropped.slice(-6).map((t) => {
    const snippet = t.content.replace(/\s+/g, " ").slice(0, 120);
    return `${t.role}: ${snippet}${t.content.length > 120 ? "…" : ""}`;
  });
  return `\n\nEARLIER CONVERSATION (summary — ${dropped.length} older turns omitted):\n${lines.join("\n")}`;
}

export function buildCoachSystemPrompt(
  context: CoachContext,
  mode: CoachMode,
  channel: "text" | "voice",
  olderTurnsNote = "",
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

REAL TIME (authoritative — never guess the clock):
- User local time is in context.clock (timezone ${context.clock.timezone}).
- Today is ${context.clock.weekdayName} (${context.clock.localDate}) at ${context.clock.localTime}.
- Schedule blocks use local wall-clock times (HH:MM) and may be limited to weekdays via schedule.todayBlocks[].weekdays.
- Compare the user's question to currentBlock / nextBlock and todayBlocks before suggesting "now" or "tonight".
- If a block does not apply today (wrong weekday), say that clearly and offer the next matching block.

REASONING:
- Briefly infer what they need (plan, reassurance, correction, or prioritization) from the last user message.
- Tie advice to clock + schedule + goals + tasksDueToday + remindersNext + courses when relevant.
- If context is missing, ask one sharp question instead of hallucinating.

${formatRules(mode, channel)}
${olderTurnsNote}

After the live context message, continue the conversation and reply to the latest user message only.`;
}

export function buildCoachMessages(
  context: CoachContext,
  history: CoachTurn[],
  mode: CoachMode,
  channel: "text" | "voice",
): AiMessage[] {
  let turns = history;
  let olderNote = "";
  if (history.length > MAX_TURNS) {
    olderNote = compressOlderTurns(history.slice(0, history.length - MAX_TURNS));
    turns = history.slice(-MAX_TURNS);
  }

  const system = buildCoachSystemPrompt(context, mode, channel, olderNote);
  const messages: AiMessage[] = [
    { role: "system", content: system },
    {
      role: "user",
      content: `Live context snapshot (authoritative JSON — use for time, schedule, tasks, reminders, finance in INR):\n${JSON.stringify(context)}`,
    },
    {
      role: "assistant",
      content: "Understood. I will use this live context for every reply.",
    },
  ];

  for (const turn of turns) {
    messages.push({
      role: turn.role === "USER" ? "user" : "assistant",
      content: turn.content,
    });
  }

  return messages;
}

/** @deprecated Use buildCoachMessages */
export function buildCoachPrompt(
  context: CoachContext,
  history: { role: string; content: string }[],
  mode: CoachMode,
  channel: "text" | "voice",
): string {
  const turns: CoachTurn[] = history.map((m) => ({
    role: m.role === "USER" || m.role === "user" ? "USER" : "ASSISTANT",
    content: m.content,
  }));
  return buildCoachMessages(context, turns, mode, channel)
    .map((m) => `${m.role}: ${m.content}`)
    .join("\n\n");
}