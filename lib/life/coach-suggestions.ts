import type { CoachMode } from "@/lib/life/coach-prompt";

export const COACH_STARTERS: Record<CoachMode, string[]> = {
  plan: [
    "What should I study in my evening block?",
    "Plan my next 90 minutes around today's schedule.",
    "What's the one task I should finish before sleep?",
  ],
  conversation: [
    "What should I focus on right now?",
    "I'm overwhelmed — help me pick one priority.",
    "Quick check-in on my week — what's slipping?",
  ],
  practice: [
    "Quiz me on closures — I'll answer out loud.",
    "Two Sum with a sorted array — is it binary search?",
    "Listen to my explanation of event loop — correct me.",
  ],
};

const FOLLOW_UPS: { match: RegExp; chips: string[] }[] = [
  {
    match: /closure|scope|hoisting/i,
    chips: ["Give me a harder closure trick question.", "When would I use a closure in React?"],
  },
  {
    match: /binary search|two sum|array|dsa/i,
    chips: ["What's the time complexity?", "Walk me through edge cases."],
  },
  {
    match: /evening|tonight|schedule|block/i,
    chips: ["What if I only have 30 minutes?", "Move this to tomorrow — still okay?"],
  },
  {
    match: /interview|system design/i,
    chips: ["One mock follow-up question.", "What would a senior expect me to add?"],
  },
];

export function coachSuggestionChips(
  mode: CoachMode,
  messages: { role: string; content: string }[],
): string[] {
  const starters = COACH_STARTERS[mode];
  if (messages.length === 0) {
    return starters.slice(0, 3);
  }

  const lastUser =
    [...messages].reverse().find((m) => m.role === "USER")?.content ??
    messages.at(-1)?.content ??
    "";

  for (const { match, chips } of FOLLOW_UPS) {
    if (match.test(lastUser)) {
      return chips.slice(0, 3);
    }
  }

  const lastAssistant = [...messages].reverse().find((m) => m.role === "ASSISTANT")?.content ?? "";
  if (lastAssistant.includes("?")) {
    return [
      "Can you simplify that?",
      "Give me a concrete example.",
      starters[0] ?? "What should I do next?",
    ].slice(0, 3);
  }

  return [
    "What should I do next?",
    mode === "practice" ? "Ask me one more drill question." : "Anything I'm missing?",
    starters[1] ?? starters[0],
  ].slice(0, 3);
}