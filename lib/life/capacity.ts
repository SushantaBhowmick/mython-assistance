import "server-only";

import {
  DEFAULT_LIFE_TIMEZONE,
  dateOnlyFromYmd,
  formatYmdInTimeZone,
  getDayOfWeekInTimeZone,
  zonedDayBounds,
} from "@/lib/datetime/timezone";
import type { ScheduleMode } from "@prisma/client";
import { blocksForDay, currentAndNextBlock, minutesForBlocks } from "@/lib/life/schedule-today";
import { loadLifeProgress } from "@/lib/life/progress";
import { prisma } from "@/lib/prisma/client";

export type ScheduleBlock = {
  label: string;
  start: string;
  end: string;
  kind: string;
  days?: number[];
};

function parseHm(hm: string): number {
  const [h, m] = hm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

function blockMinutes(block: ScheduleBlock, dayOfWeek: number): number {
  if (block.days && block.days.length > 0 && !block.days.includes(dayOfWeek)) {
    return 0;
  }
  const start = parseHm(block.start);
  const end = parseHm(block.end);
  return Math.max(0, end - start);
}

export function learningAndFocusCapacityMinutes(
  blocks: ScheduleBlock[],
  dayOfWeek: number,
): { totalDayMinutes: number; learningMinutes: number; focusMinutes: number } {
  let totalDayMinutes = 0;
  let learningMinutes = 0;
  let focusMinutes = 0;

  for (const block of blocks) {
    const mins = blockMinutes(block, dayOfWeek);
    totalDayMinutes += mins;
    if (block.kind === "learning") learningMinutes += mins;
    if (block.kind === "learning" || block.kind === "personal") focusMinutes += mins;
  }

  return { totalDayMinutes, learningMinutes, focusMinutes };
}

export async function loadTodayCapacity(
  userId: string,
  workspaceId: string,
  mode: ScheduleMode = "TARGET",
  at = new Date(),
  timeZone?: string,
) {
  let tz = timeZone;
  if (!tz) {
    const ws = await prisma.workspace.findUnique({
      where: { id: workspaceId },
      select: { timezone: true },
    });
    tz = ws?.timezone ?? DEFAULT_LIFE_TIMEZONE;
  }

  const dayOfWeek = getDayOfWeekInTimeZone(at, tz);
  const profile = await prisma.userScheduleProfile.findFirst({
    where: { workspaceId, mode },
    orderBy: { updatedAt: "desc" },
  });

  const blocks = (profile?.blocks as ScheduleBlock[] | null) ?? [];
  const todayBlockList = blocksForDay(blocks, dayOfWeek);
  const { currentBlock, nextBlock } = currentAndNextBlock(blocks, at, tz);
  const rawScheduleMinutes = minutesForBlocks(todayBlockList);
  const schedulePlannedMinutes = Math.min(1440, rawScheduleMinutes);
  const { learningMinutes, focusMinutes } = learningAndFocusCapacityMinutes(blocks, dayOfWeek);
  const dateYmd = formatYmdInTimeZone(at, tz);
  const progress = await loadLifeProgress(userId, workspaceId, dateOnlyFromYmd(dateYmd));

  const { start: todayStart, end: todayEnd } = zonedDayBounds(at, tz);

  const [taskAgg, timeEntryAgg, sessionAgg, calendarBusy] = await Promise.all([
    prisma.task.aggregate({
      where: {
        userId,
        OR: [{ workspaceId }, { workspaceId: null }],
        status: { in: ["TODO", "IN_PROGRESS"] },
        dueAt: { gte: todayStart, lte: todayEnd },
      },
      _sum: { estimatedMinutes: true, actualMinutes: true },
    }),
    prisma.taskTimeEntry.aggregate({
      where: {
        userId,
        createdAt: { gte: todayStart, lte: todayEnd },
      },
      _sum: { minutes: true },
    }),
    prisma.studySession.aggregate({
      where: {
        userId,
        studiedAt: { gte: todayStart, lte: todayEnd },
      },
      _sum: { minutes: true },
    }),
    prisma.calendarBusyBlock.aggregate({
      where: {
        userId,
        startsAt: { lt: todayEnd },
        endsAt: { gt: todayStart },
      },
      _count: true,
    }),
  ]);

  const taskPlannedMinutes = taskAgg._sum.estimatedMinutes ?? 0;
  const taskActual = taskAgg._sum.actualMinutes ?? 0;
  const studyTrackedMinutes = sessionAgg._sum.minutes ?? 0;
  const taskTimeTrackedMinutes = timeEntryAgg._sum.minutes ?? 0;
  const trackedMinutes = studyTrackedMinutes + taskTimeTrackedMinutes + taskActual;
  const totalPlannedMinutes = Math.min(
    1440,
    taskPlannedMinutes + schedulePlannedMinutes,
  );
  const remainingFocusMinutes = Math.max(0, focusMinutes - trackedMinutes);

  return {
    date: dateYmd,
    timeZone: tz,
    learningCapacityMinutes: learningMinutes,
    focusCapacityMinutes: focusMinutes,
    plannedMinutes: totalPlannedMinutes,
    taskPlannedMinutes,
    schedulePlannedMinutes,
    trackedMinutes,
    studyTrackedMinutes,
    taskTimeTrackedMinutes,
    remainingCapacityMinutes: remainingFocusMinutes,
    remainingFocusMinutes,
    todayBlocks: todayBlockList,
    currentBlock,
    nextBlock,
    progress,
    tasksCompletedToday: await prisma.task.count({
      where: {
        userId,
        OR: [{ workspaceId }, { workspaceId: null }],
        status: "DONE",
        completedAt: { gte: todayStart, lte: todayEnd },
      },
    }),
    calendarBusyCount: calendarBusy._count,
    scheduleBlocks: blocks,
  };
}