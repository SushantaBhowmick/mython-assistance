import "server-only";

import { addDays, endOfDay, startOfDay } from "date-fns";

import {
  DEFAULT_LIFE_TIMEZONE,
  zonedDayBounds,
} from "@/lib/datetime/timezone";
import { detectScheduleConflictsFromBlocks } from "@/lib/life/schedule-conflicts";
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
  timeZone?: string,
) {
  const capacity = await import("@/lib/life/capacity");
  const tz =
    timeZone ??
    (
      await prisma.workspace.findUnique({
        where: { id: workspaceId },
        select: { timezone: true },
      })
    )?.timezone ??
    DEFAULT_LIFE_TIMEZONE;

  const day = await capacity.loadTodayCapacity(userId, workspaceId, "TARGET", at, tz);
  return detectScheduleConflictsFromBlocks(
    userId,
    (day.scheduleBlocks ?? []) as import("@/lib/life/capacity").ScheduleBlock[],
    at,
    tz,
  );
}