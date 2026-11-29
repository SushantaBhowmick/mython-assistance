import "server-only";

import type { ScheduleBlock } from "@/lib/life/capacity";

function parseHm(hm: string): number {
  const [h, m] = hm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

export function blocksForDay(blocks: ScheduleBlock[], dayOfWeek: number): ScheduleBlock[] {
  return blocks
    .filter((b) => !b.days?.length || b.days.includes(dayOfWeek))
    .sort((a, b) => parseHm(a.start) - parseHm(b.start));
}

export function minutesForBlocks(blocks: ScheduleBlock[]): number {
  return blocks.reduce((sum, b) => sum + Math.max(0, parseHm(b.end) - parseHm(b.start)), 0);
}

export function currentAndNextBlock(blocks: ScheduleBlock[], at: Date) {
  const dayBlocks = blocksForDay(blocks, at.getDay());
  const nowMins = at.getHours() * 60 + at.getMinutes();

  let current: ScheduleBlock | null = null;
  let next: ScheduleBlock | null = null;

  for (const block of dayBlocks) {
    const start = parseHm(block.start);
    const end = parseHm(block.end);
    if (nowMins >= start && nowMins < end) current = block;
    else if (nowMins < start && !next) next = block;
  }

  return { todayBlocks: dayBlocks, currentBlock: current, nextBlock: next };
}