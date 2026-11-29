import "server-only";

import { addMinutes, startOfDay } from "date-fns";

import type { ScheduleBlock } from "@/lib/life/capacity";
import { blocksForDay } from "@/lib/life/schedule-today";

export type SuggestedDayTask = {
  title: string;
  description: string | null;
  estimatedMinutes: number;
  dueAt: string;
  blockKind: string;
  blockLabel: string;
};

const ACTIONABLE_KINDS = new Set(["learning", "personal", "gym", "work"]);

function parseHm(hm: string): number {
  const [h, m] = hm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

function dueAtForBlock(at: Date, startHm: string): Date {
  const base = startOfDay(at);
  const mins = parseHm(startHm);
  return addMinutes(base, mins);
}

export function suggestTasksFromSchedule(
  allBlocks: ScheduleBlock[],
  at: Date = new Date(),
): SuggestedDayTask[] {
  const dayBlocks = blocksForDay(allBlocks, at.getDay());

  return dayBlocks
    .filter((b) => ACTIONABLE_KINDS.has(b.kind))
    .map((b) => {
      const estimatedMinutes = Math.max(15, parseHm(b.end) - parseHm(b.start));
      return {
        title: b.label,
        description: `Scheduled block (${b.start}–${b.end}, ${b.kind})`,
        estimatedMinutes,
        dueAt: dueAtForBlock(at, b.start).toISOString(),
        blockKind: b.kind,
        blockLabel: b.label,
      };
    });
}