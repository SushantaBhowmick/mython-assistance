import "server-only";

import { format } from "date-fns";

import { aiGenerate, isAiConfigured } from "@/lib/ai";
import { loadTodayCapacity } from "@/lib/life/capacity";
import { buildCoachContext } from "@/lib/life/coach";

export async function buildParentNudge(
  userId: string,
  workspaceId: string,
  period: "morning" | "evening",
) {
  const capacity = await loadTodayCapacity(userId, workspaceId);
  const coachCtx = await buildCoachContext(userId, workspaceId);

  const ruleLines = [
    period === "morning"
      ? `Good morning. Today is ${format(new Date(), "EEEE, MMM d")}.`
      : `Evening check-in for ${format(new Date(), "EEEE, MMM d")}.`,
    capacity.currentBlock
      ? `Right now: ${capacity.currentBlock.label} (${capacity.currentBlock.start}–${capacity.currentBlock.end}).`
      : capacity.nextBlock
        ? `Next up: ${capacity.nextBlock.label} at ${capacity.nextBlock.start}.`
        : capacity.todayBlocks.length > 0
          ? `You have ${capacity.todayBlocks.length} blocks on your routine today.`
          : `No routine blocks for today — upload or fix schedule under Life plan → Routine.`,
    `Planned: ${capacity.plannedMinutes}m · Tracked: ${capacity.trackedMinutes}m · Focus left: ${capacity.remainingCapacityMinutes}m.`,
    `Overall milestones: ${capacity.progress.overall.milestonesDone}/${capacity.progress.overall.milestonesTotal}.`,
    `Study today: ${coachCtx.studyMinutesToday} minutes logged.`,
  ];

  let text = ruleLines.join("\n");

  if (isAiConfigured()) {
    const prompt =
      period === "morning"
        ? `You are a supportive parent-like coach. Write 4-6 short lines for morning: what matters today, one study focus, one kind constraint. No guilt.

Facts:
${ruleLines.join("\n")}

Active goals/milestones:
${JSON.stringify(coachCtx.goals)}`
        : `You are a supportive parent-like coach. Write 4-6 short lines for evening: what went well, honest remaining items, one small win for tomorrow. No guilt.

Facts:
${ruleLines.join("\n")}
Tasks completed today: ${capacity.tasksCompletedToday}`;

    try {
      const result = await aiGenerate({
        taskType: period === "morning" ? "parent-morning" : "parent-evening",
        userId,
        prompt,
        maxTokens: 400,
        temperature: 0.5,
      });
      text = result.text.trim();
    } catch {
      // keep rule-based text
    }
  }

  return {
    period,
    text,
    at: new Date().toISOString(),
    snapshot: {
      plannedMinutes: capacity.plannedMinutes,
      trackedMinutes: capacity.trackedMinutes,
      blocksToday: capacity.todayBlocks.length,
    },
  };
}