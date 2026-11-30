import "server-only";

import { addDays, endOfDay, startOfDay } from "date-fns";
import { ReminderStatus, TaskStatus, TransactionType } from "@prisma/client";

import { greetingForLocalHour } from "@/lib/dashboard/greeting";
import {
  DEFAULT_LIFE_TIMEZONE,
  getHourInTimeZone,
  zonedDayBounds,
} from "@/lib/datetime/timezone";
import { getActiveWorkspace } from "@/lib/life/workspace";
import { isNotesUnlocked } from "@/lib/notes/vault";
import { getEffectiveRemindAt, reminderInclude } from "@/lib/reminders/serialize";
import { prisma } from "@/lib/prisma/client";

/** Lightweight context for today-brief — avoids full dashboard summary. */
export async function buildBriefContext(userId: string) {
  const now = new Date();
  const workspace = await getActiveWorkspace(userId);
  const timeZone = workspace.timezone || DEFAULT_LIFE_TIMEZONE;
  const { start: todayStart, end: todayEnd } = zonedDayBounds(now, timeZone);
  const weekEnd = zonedDayBounds(addDays(now, 7), timeZone).end;
  const notesUnlocked = await isNotesUnlocked(userId);
  const monthStart = startOfDay(new Date(now.getFullYear(), now.getMonth(), 1));

  const [
    profile,
    tasksTodayRows,
    tasksOverdueRows,
    remindersRows,
    notesRecentRows,
    activeCourses,
    interviews,
    monthExpenses,
    counts,
  ] = await Promise.all([
    prisma.profile.findUnique({
      where: { userId },
      select: { name: true, dashboardFocus: true },
    }),
    prisma.task.findMany({
      where: {
        userId,
        status: { in: [TaskStatus.TODO, TaskStatus.IN_PROGRESS] },
        dueAt: { gte: todayStart, lte: todayEnd },
      },
      orderBy: [{ priority: "desc" }, { dueAt: "asc" }],
      take: 8,
      select: { title: true },
    }),
    prisma.task.findMany({
      where: {
        userId,
        status: { in: [TaskStatus.TODO, TaskStatus.IN_PROGRESS] },
        dueAt: { lt: todayStart },
      },
      orderBy: { dueAt: "asc" },
      take: 8,
      select: { title: true },
    }),
    prisma.reminder.findMany({
      where: {
        userId,
        status: { in: [ReminderStatus.PENDING, ReminderStatus.SNOOZED] },
      },
      include: reminderInclude,
      orderBy: { remindAt: "asc" },
      take: 8,
    }),
    notesUnlocked
      ? prisma.note.findMany({
          where: { userId },
          orderBy: { updatedAt: "desc" },
          take: 5,
          select: { title: true },
        })
      : Promise.resolve([]),
    prisma.course.findMany({
      where: { userId, status: "ACTIVE" },
      include: { topics: { select: { completed: true } } },
      take: 5,
    }),
    prisma.interview.findMany({
      where: {
        scheduledAt: { gte: now, lte: endOfDay(addDays(now, 7)) },
        application: { userId },
      },
      include: { application: { select: { company: true, role: true } } },
      orderBy: { scheduledAt: "asc" },
      take: 5,
    }),
    prisma.transaction.aggregate({
      where: { userId, type: TransactionType.EXPENSE, occurredAt: { gte: monthStart } },
      _sum: { amount: true },
    }),
    Promise.all([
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
      notesUnlocked ? prisma.note.count({ where: { userId } }) : Promise.resolve(0),
      prisma.reminder.count({
        where: { userId, status: { in: [ReminderStatus.PENDING, ReminderStatus.SNOOZED] } },
      }),
      prisma.course.count({ where: { userId, status: "ACTIVE" } }),
    ]).then(([tasksToday, tasksOverdue, notes, remindersUpcoming, learningActive]) => ({
      tasksToday,
      tasksOverdue,
      notes,
      remindersUpcoming,
      bookmarks: 0,
      learningActive,
      applicationsActive: 0,
    })),
  ]);

  const greeting = greetingForLocalHour(getHourInTimeZone(now, timeZone));
  const reminders = remindersRows
    .map((r) => ({
      title: r.title,
      at: getEffectiveRemindAt(r)?.toISOString() ?? r.remindAt.toISOString(),
    }))
    .filter((r) => {
      const at = Date.parse(r.at);
      return at >= now.getTime() && at <= weekEnd.getTime();
    })
    .slice(0, 5);

  return {
    name: profile?.name ?? "there",
    focus: profile?.dashboardFocus ?? null,
    greeting,
    tasksToday: tasksTodayRows.map((t) => t.title),
    tasksOverdue: tasksOverdueRows.map((t) => t.title),
    reminders,
    recentNotes: notesRecentRows.map((n) => n.title),
    courses: activeCourses.map((c) => {
      const total = c.topics.length;
      const done = c.topics.filter((t) => t.completed).length;
      return {
        title: c.title,
        progress: total === 0 ? 0 : Math.round((done / total) * 100),
      };
    }),
    interviews: interviews.map((i) => ({
      company: i.application.company,
      role: i.application.role,
      at: i.scheduledAt.toISOString(),
      type: i.type,
    })),
    monthExpenseTotal: monthExpenses._sum.amount?.toString() ?? "0",
    counts,
  };
}

export function briefPromptFromContext(ctx: Awaited<ReturnType<typeof buildBriefContext>>) {
  return `You are a personal assistant for a single user building a Personal OS app.

Write a concise "Today" brief in markdown (max 8 bullet points). Be practical, warm, and action-oriented. No filler.

User: ${ctx.name}
Greeting context: ${ctx.greeting}
Dashboard focus: ${ctx.focus ?? "not set"}

Tasks due today: ${ctx.tasksToday.length ? ctx.tasksToday.join("; ") : "none"}
Overdue tasks: ${ctx.tasksOverdue.length ? ctx.tasksOverdue.join("; ") : "none"}
Upcoming reminders: ${
    ctx.reminders.length
      ? ctx.reminders.map((r) => `${r.title} (${r.at})`).join("; ")
      : "none"
  }
Recent notes: ${ctx.recentNotes.length ? ctx.recentNotes.join("; ") : "none"}
Active courses: ${
    ctx.courses.length
      ? ctx.courses.map((c) => `${c.title} (${c.progress}%)`).join("; ")
      : "none"
  }
Upcoming interviews (7d): ${
    ctx.interviews.length
      ? ctx.interviews
          .map((i) => `${i.role} at ${i.company} (${i.at})`)
          .join("; ")
      : "none"
  }
Month expenses so far: ${ctx.monthExpenseTotal}

Include: top 3 priorities for today, one optional learning nudge if courses exist, and one line on balance/wellbeing. Use ## Today as the title.`;
}