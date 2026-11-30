import { addDays } from "date-fns";
import { ReminderStatus, TaskStatus } from "@prisma/client";

import {
  DEFAULT_LIFE_TIMEZONE,
  dateOnlyFromYmd,
  formatYmdInTimeZone,
  getHourInTimeZone,
  zonedDayBounds,
} from "@/lib/datetime/timezone";
import { greetingForLocalHour } from "@/lib/dashboard/greeting";
import type { DashboardSummary } from "@/modules/dashboard/types";
import { serializeNoteSummary } from "@/lib/notes/serialize";
import { isNotesUnlocked } from "@/lib/notes/vault";
import { serializeReminder, reminderInclude, getEffectiveRemindAt } from "@/lib/reminders/serialize";
import { serializeTask } from "@/lib/tasks/serialize";
import { loadTodayCapacity, type ScheduleBlock } from "@/lib/life/capacity";
import { detectScheduleConflictsFromBlocks } from "@/lib/life/schedule-conflicts";
import { serializeRoutine } from "@/lib/life/serialize";
import { getActiveWorkspace } from "@/lib/life/workspace";
import { prisma } from "@/lib/prisma/client";
import { CourseStatus, ApplicationStatus } from "@prisma/client";

export type { DashboardSummary };

export async function loadDashboardSummary(userId: string): Promise<DashboardSummary> {
  const now = new Date();
  const workspace = await getActiveWorkspace(userId);
  const timeZone = workspace.timezone || DEFAULT_LIFE_TIMEZONE;
  const { start: todayStart, end: todayEnd } = zonedDayBounds(now, timeZone);
  const weekEnd = zonedDayBounds(addDays(now, 7), timeZone).end;
  const notesUnlocked = await isNotesUnlocked(userId);

  const [
    profile,
    tasksTodayRows,
    tasksOverdueRows,
    remindersRows,
    notesRecentRows,
    notesPinnedRows,
    musicStat,
    notesCount,
    bookmarksCount,
    remindersUpcomingCount,
    learningActiveCount,
    applicationsActiveCount,
  ] = await Promise.all([
    prisma.profile.findUnique({ where: { userId }, select: { dashboardFocus: true } }),
    prisma.task.findMany({
      where: {
        userId,
        status: { in: [TaskStatus.TODO, TaskStatus.IN_PROGRESS] },
        dueAt: { gte: todayStart, lte: todayEnd },
      },
      orderBy: [{ priority: "desc" }, { dueAt: "asc" }],
      take: 5,
    }),
    prisma.task.findMany({
      where: {
        userId,
        status: { in: [TaskStatus.TODO, TaskStatus.IN_PROGRESS] },
        dueAt: { lt: todayStart },
      },
      orderBy: { dueAt: "asc" },
      take: 5,
    }),
    prisma.reminder.findMany({
      where: {
        userId,
        status: { in: [ReminderStatus.PENDING, ReminderStatus.SNOOZED] },
      },
      include: reminderInclude,
      orderBy: { remindAt: "asc" },
      take: 20,
    }),
    notesUnlocked
      ? prisma.note.findMany({
          where: { userId },
          orderBy: { updatedAt: "desc" },
          take: 3,
        })
      : Promise.resolve([]),
    notesUnlocked
      ? prisma.note.findMany({
          where: { userId, pinned: true },
          orderBy: { updatedAt: "desc" },
          take: 3,
        })
      : Promise.resolve([]),
    prisma.trackStats.findFirst({
      where: { userId },
      include: { track: true },
      orderBy: { lastPlayedAt: "desc" },
    }),
    notesUnlocked ? prisma.note.count({ where: { userId } }) : Promise.resolve(0),
    prisma.bookmark.count({ where: { userId } }),
    prisma.reminder.count({
      where: {
        userId,
        status: { in: [ReminderStatus.PENDING, ReminderStatus.SNOOZED] },
        remindAt: { lte: weekEnd },
      },
    }),
    prisma.course.count({
      where: { userId, status: CourseStatus.ACTIVE },
    }),
    prisma.jobApplication.count({
      where: {
        userId,
        status: {
          in: [
            ApplicationStatus.WISHLIST,
            ApplicationStatus.APPLIED,
            ApplicationStatus.SCREENING,
            ApplicationStatus.INTERVIEW,
          ],
        },
      },
    }),
  ]);

  const remindersNext = remindersRows
    .map(serializeReminder)
    .filter((r) => new Date(r.effectiveAt) >= now && new Date(r.effectiveAt) <= weekEnd)
    .slice(0, 5);

  const [tasksTodayCount, tasksOverdueCount, capacity, nextTaskRow, milestoneRows, routineRows] =
    await Promise.all([
    prisma.task.count({
      where: {
        userId,
        status: { in: [TaskStatus.TODO, TaskStatus.IN_PROGRESS] },
        dueAt: { gte: todayStart, lte: todayEnd },
      },
    }),
    prisma.task.count({
      where: {
        userId,
        status: { in: [TaskStatus.TODO, TaskStatus.IN_PROGRESS] },
        dueAt: { lt: todayStart },
      },
    }),
      loadTodayCapacity(userId, workspace.id, "TARGET", now, timeZone),
      prisma.task.findFirst({
        where: {
          userId,
          OR: [{ workspaceId: workspace.id }, { workspaceId: null }],
          status: { in: [TaskStatus.TODO, TaskStatus.IN_PROGRESS] },
        },
        orderBy: [{ priority: "desc" }, { dueAt: "asc" }, { updatedAt: "desc" }],
      }),
      prisma.milestone.findMany({
        where: {
          userId,
          status: { in: ["PENDING", "IN_PROGRESS"] },
          goal: { workspaceId: workspace.id, status: "ACTIVE" },
        },
        include: { goal: { select: { title: true } } },
        orderBy: { dueAt: "asc" },
        take: 5,
      }),
      prisma.routine.findMany({
        where: { userId, workspaceId: workspace.id, active: true },
        include: {
          logs: {
            where: { date: { gte: dateOnlyFromYmd(formatYmdInTimeZone(now, timeZone)) } },
            take: 2,
          },
        },
        take: 6,
      }),
    ]);

  const conflicts = await detectScheduleConflictsFromBlocks(
    userId,
    (capacity.scheduleBlocks ?? []) as ScheduleBlock[],
    now,
    timeZone,
  );

  const musicContinue = musicStat
    ? {
        videoId: musicStat.track.videoId,
        title: musicStat.track.title,
        channelTitle: musicStat.track.channelTitle,
        thumbnailUrl: musicStat.track.thumbnailUrl,
        lastPlayedAt: musicStat.lastPlayedAt.toISOString(),
      }
    : null;

  return {
    greeting: greetingForLocalHour(getHourInTimeZone(now, timeZone)),
    focus: profile?.dashboardFocus ?? null,
    counts: {
      tasksToday: tasksTodayCount,
      tasksOverdue: tasksOverdueCount,
      notes: notesCount,
      remindersUpcoming: remindersUpcomingCount,
      bookmarks: bookmarksCount,
      learningActive: learningActiveCount,
      applicationsActive: applicationsActiveCount,
    },
    tasksToday: tasksTodayRows.map(serializeTask),
    tasksOverdue: tasksOverdueRows.map(serializeTask),
    remindersNext,
    notesRecent: notesRecentRows.map(serializeNoteSummary),
    notesPinned: notesPinnedRows.map(serializeNoteSummary),
    musicContinue,
    life: {
      workspaceId: workspace.id,
      timezone: timeZone,
      capacity,
      nextTask: nextTaskRow ? serializeTask(nextTaskRow) : null,
      activeMilestones: milestoneRows.map((m) => ({
        id: m.id,
        title: m.title,
        goalTitle: m.goal.title,
        dueAt: m.dueAt?.toISOString() ?? null,
      })),
      routinesToday: routineRows.map(serializeRoutine),
      calendarConflicts: conflicts,
    },
  };
}

/** Used by reminder dispatch to find due items */
export async function findDueRemindersForUser(userId: string) {
  const rows = await prisma.reminder.findMany({
    where: {
      userId,
      status: { in: [ReminderStatus.PENDING, ReminderStatus.SNOOZED] },
      notifiedAt: null,
    },
    include: reminderInclude,
  });

  const now = new Date();
  return rows.filter((row) => getEffectiveRemindAt(row) <= now);
}
