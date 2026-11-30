import "server-only";

import type { ScheduleBlock } from "@/lib/life/capacity";
import {
  DEFAULT_LIFE_TIMEZONE,
  formatYmdInTimeZone,
  zonedDayBounds,
  zonedWallTimeToUtc,
} from "@/lib/datetime/timezone";
import { prisma } from "@/lib/prisma/client";

export async function detectScheduleConflictsFromBlocks(
  userId: string,
  blocks: ScheduleBlock[],
  at: Date,
  timeZone: string = DEFAULT_LIFE_TIMEZONE,
): Promise<Array<{ type: string; message: string }>> {
  const { start: todayStart, end: todayEnd } = zonedDayBounds(at, timeZone);
  const ymd = formatYmdInTimeZone(at, timeZone);

  const busy = await prisma.calendarBusyBlock.findMany({
    where: {
      userId,
      startsAt: { lt: todayEnd },
      endsAt: { gt: todayStart },
    },
    take: 20,
  });

  const conflicts: Array<{ type: string; message: string }> = [];

  for (const block of blocks) {
    if (block.kind !== "learning" && block.kind !== "personal") continue;
    const [sh, sm] = block.start.split(":").map(Number);
    const [eh, em] = block.end.split(":").map(Number);
    const blockStart = zonedWallTimeToUtc(ymd, sh ?? 0, sm ?? 0, 0, timeZone);
    const blockEnd = zonedWallTimeToUtc(ymd, eh ?? 0, em ?? 0, 0, timeZone);

    for (const b of busy) {
      if (b.startsAt < blockEnd && b.endsAt > blockStart) {
        conflicts.push({
          type: "calendar_overlap",
          message: `${block.label} overlaps with calendar: ${b.title ?? "Event"}`,
        });
        if (conflicts.length >= 3) return conflicts;
      }
    }
  }

  return conflicts;
}