import "server-only";

import { addDays, endOfDay, startOfDay } from "date-fns";

import { listCalendarEvents } from "@/lib/google/calendar-client";
import { getConnectionAuth } from "@/lib/google/sync-task-event";
import { prisma } from "@/lib/prisma/client";

export async function syncCalendarBusyBlocks(userId: string, at = new Date()) {
  const ctx = await getConnectionAuth(userId);
  if (!ctx) return { synced: 0, connected: false };

  const timeMin = startOfDay(at);
  const timeMax = endOfDay(addDays(at, 7));
  const events = await listCalendarEvents(ctx.auth, timeMin, timeMax);

  for (const event of events) {
    await prisma.calendarBusyBlock.upsert({
      where: {
        userId_externalId: { userId, externalId: event.id },
      },
      create: {
        userId,
        externalId: event.id,
        title: event.title,
        startsAt: event.startsAt,
        endsAt: event.endsAt,
      },
      update: {
        title: event.title,
        startsAt: event.startsAt,
        endsAt: event.endsAt,
        syncedAt: new Date(),
      },
    });
  }

  return { synced: events.length, connected: true };
}

export async function detectScheduleConflicts(
  userId: string,
  workspaceId: string,
  at = new Date(),
) {
  const capacity = await import("@/lib/life/capacity");
  const day = await capacity.loadTodayCapacity(userId, workspaceId, "TARGET", at);
  const blocks = day.scheduleBlocks as Array<{ start: string; end: string; kind: string; label: string }>;

  const todayStart = startOfDay(at);
  const todayEnd = endOfDay(at);
  const busy = await prisma.calendarBusyBlock.findMany({
    where: {
      userId,
      startsAt: { lt: todayEnd },
      endsAt: { gt: todayStart },
    },
  });

  const conflicts: Array<{ type: string; message: string }> = [];

  for (const block of blocks) {
    if (block.kind !== "learning" && block.kind !== "personal") continue;
    const [sh, sm] = block.start.split(":").map(Number);
    const [eh, em] = block.end.split(":").map(Number);
    const blockStart = new Date(at);
    blockStart.setHours(sh ?? 0, sm ?? 0, 0, 0);
    const blockEnd = new Date(at);
    blockEnd.setHours(eh ?? 0, em ?? 0, 0, 0);

    for (const b of busy) {
      if (b.startsAt < blockEnd && b.endsAt > blockStart) {
        conflicts.push({
          type: "calendar_overlap",
          message: `${block.label} overlaps with calendar: ${b.title ?? "Event"}`,
        });
      }
    }
  }

  return conflicts;
}