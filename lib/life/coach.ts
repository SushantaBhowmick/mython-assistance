import "server-only";

import { ReminderStatus, TaskStatus, TransactionType } from "@prisma/client";

import { aiGenerate, isAiConfigured } from "@/lib/ai";
import {
  dateOnlyFromYmd,
  formatDateInTimeZone,
  formatTimeInTimeZone,
  formatYmdInTimeZone,
  getDayOfWeekInTimeZone,
  zonedDayBounds,
} from "@/lib/datetime/timezone";
import { monthRange, serializeMonthSummary } from "@/lib/finance/serialize";
import { loadTodayCapacity, type ScheduleBlock } from "@/lib/life/capacity";
import { buildCoachMessages, type CoachMode } from "@/lib/life/coach-prompt";
import {
  normalizeCoachMarkdown,
  speakTextFromCoachReply,
} from "@/lib/life/coach-speech";
import { isNotesUnlocked } from "@/lib/notes/vault";
import { getEffectiveRemindAt, reminderInclude } from "@/lib/reminders/serialize";
import { prisma } from "@/lib/prisma/client";

function parseHm(hm: string): number {
  const [h, m] = hm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

const WEEKDAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export type CoachContext = {
  clock: {
    timezone: string;
    localDate: string;
    localTime: string;
    weekdayIndex: number;
    weekdayName: string;
    iso: string;
  };
  focus: string | null;
  goals: { title: string; milestones: string[] }[];
  studyMinutesToday: number;
  tasksDueToday: string[];
  remindersNext: { title: string; at: string }[];
  courses: { title: string; progressPercent: number }[];
  routinesToday: { title: string; completedToday: boolean }[];
  recentNoteTitles: string[];
  finance: {
    month: string;
    income: string;
    expense: string;
    net: string;
    recent: { description: string | null; amount: string; type: string; categoryName: string | null }[];
  };
  recentProblems: { title: string; result: string | null; topic: string | null }[];
  schedule: {
    date: string;
    currentBlock: { label: string; start: string; end: string } | null;
    nextBlock: { label: string; start: string; end: string } | null;
    todayBlocks: {
      label: string;
      start: string;
      end: string;
      kind: string;
      weekdays: string;
    }[];
    eveningBlocks: { label: string; start: string; end: string; kind: string }[];
    learningMinutesCapacity: number;
    trackedStudyMinutes: number;
    remainingFocusMinutes: number;
  };
};

export type CoachTurn = { role: "USER" | "ASSISTANT"; content: string };

function weekdayLabelForBlock(block: ScheduleBlock): string {
  if (!block.days?.length) return "every day";
  return block.days.map((d) => WEEKDAY_NAMES[d] ?? String(d)).join(", ");
}

export async function buildCoachContext(userId: string, workspaceId: string): Promise<CoachContext> {
  const at = new Date();
  const capacity = await loadTodayCapacity(userId, workspaceId, "TARGET", at);
  const tz = capacity.timeZone;
  const { start: todayStart, end: todayEnd } = zonedDayBounds(at, tz);
  const weekEnd = zonedDayBounds(
    new Date(at.getTime() + 7 * 24 * 60 * 60 * 1000),
    tz,
  ).end;
  const notesUnlocked = await isNotesUnlocked(userId);
  const dateYmd = formatYmdInTimeZone(at, tz);
  const routineLogDate = dateOnlyFromYmd(dateYmd);

  const financeMonth = monthRange(formatYmdInTimeZone(at, tz).slice(0, 7));

  const [
    goals,
    attempts,
    tasksDueToday,
    profile,
    reminderRows,
    activeCourses,
    routineRows,
    recentNotes,
    incomeAgg,
    expenseAgg,
    recentTx,
  ] = await Promise.all([
    prisma.goal.findMany({
      where: { userId, workspaceId, status: "ACTIVE" },
      include: { milestones: { where: { status: { not: "DONE" } }, take: 5 } },
      take: 5,
    }),
    prisma.problemAttempt.findMany({
      where: { userId, workspaceId },
      orderBy: { attemptedAt: "desc" },
      take: 5,
    }),
    prisma.task.findMany({
      where: {
        userId,
        OR: [{ workspaceId }, { workspaceId: null }],
        status: { in: [TaskStatus.TODO, TaskStatus.IN_PROGRESS] },
        dueAt: { gte: todayStart, lte: todayEnd },
      },
      orderBy: [{ priority: "desc" }, { dueAt: "asc" }],
      take: 6,
      select: { title: true },
    }),
    prisma.profile.findUnique({
      where: { userId },
      select: { dashboardFocus: true },
    }),
    prisma.reminder.findMany({
      where: {
        userId,
        status: { in: [ReminderStatus.PENDING, ReminderStatus.SNOOZED] },
      },
      include: reminderInclude,
      orderBy: { remindAt: "asc" },
      take: 12,
    }),
    prisma.course.findMany({
      where: { userId, status: "ACTIVE" },
      include: { topics: { select: { completed: true } } },
      take: 5,
    }),
    prisma.routine.findMany({
      where: { userId, workspaceId, active: true },
      include: {
        logs: {
          where: { date: routineLogDate, completed: true },
          take: 1,
        },
      },
      take: 8,
    }),
    notesUnlocked
      ? prisma.note.findMany({
          where: { userId },
          orderBy: { updatedAt: "desc" },
          take: 3,
          select: { title: true },
        })
      : Promise.resolve([]),
    prisma.transaction.aggregate({
      where: {
        userId,
        type: TransactionType.INCOME,
        occurredAt: { gte: financeMonth.start, lt: financeMonth.end },
      },
      _sum: { amount: true },
    }),
    prisma.transaction.aggregate({
      where: {
        userId,
        type: TransactionType.EXPENSE,
        occurredAt: { gte: financeMonth.start, lt: financeMonth.end },
      },
      _sum: { amount: true },
    }),
    prisma.transaction.findMany({
      where: {
        userId,
        occurredAt: { gte: financeMonth.start, lt: financeMonth.end },
      },
      orderBy: { occurredAt: "desc" },
      take: 5,
      select: {
        type: true,
        amount: true,
        description: true,
        category: { select: { name: true } },
      },
    }),
  ]);

  const financeSummary = serializeMonthSummary({
    month: financeMonth.normalized,
    income: incomeAgg._sum.amount,
    expense: expenseAgg._sum.amount,
    transactionCount: recentTx.length,
  });

  const weekdayIndex = getDayOfWeekInTimeZone(at, tz);
  const clock = {
    timezone: tz,
    localDate: formatDateInTimeZone(at, tz),
    localTime: formatTimeInTimeZone(at, tz),
    weekdayIndex,
    weekdayName: WEEKDAY_NAMES[weekdayIndex] ?? "Today",
    iso: at.toISOString(),
  };

  const remindersNext = reminderRows
    .map((r) => ({
      title: r.title,
      at: getEffectiveRemindAt(r)?.toISOString() ?? r.remindAt.toISOString(),
    }))
    .filter((r) => {
      const t = Date.parse(r.at);
      return t >= at.getTime() && t <= weekEnd.getTime();
    })
    .slice(0, 5);

  const todayBlocks = capacity.todayBlocks.map((b) => ({
    label: b.label,
    start: b.start,
    end: b.end,
    kind: b.kind,
    weekdays: weekdayLabelForBlock(b),
  }));

  const eveningBlocks = capacity.todayBlocks
    .filter((b) => parseHm(b.start) >= 17 * 60 || b.kind === "learning")
    .map((b) => ({
      label: b.label,
      start: b.start,
      end: b.end,
      kind: b.kind,
    }));

  return {
    clock,
    focus: profile?.dashboardFocus ?? null,
    goals: goals.map((g) => ({
      title: g.title,
      milestones: g.milestones.map((m) => m.title),
    })),
    studyMinutesToday: capacity.studyTrackedMinutes,
    tasksDueToday: tasksDueToday.map((t) => t.title),
    remindersNext,
    courses: activeCourses.map((c) => {
      const total = c.topics.length;
      const done = c.topics.filter((t) => t.completed).length;
      return {
        title: c.title,
        progressPercent: total === 0 ? 0 : Math.round((done / total) * 100),
      };
    }),
    routinesToday: routineRows.map((r) => ({
      title: r.title,
      completedToday: r.logs.length > 0,
    })),
    recentNoteTitles: recentNotes.map((n) => n.title),
    finance: {
      month: financeSummary.month,
      income: financeSummary.income,
      expense: financeSummary.expense,
      net: financeSummary.net,
      recent: recentTx.map((t) => ({
        description: t.description,
        amount: t.amount.toString(),
        type: t.type,
        categoryName: t.category?.name ?? null,
      })),
    },
    recentProblems: attempts.map((a) => ({
      title: a.title,
      result: a.result,
      topic: a.topic,
    })),
    schedule: {
      date: capacity.date,
      currentBlock: capacity.currentBlock,
      nextBlock: capacity.nextBlock,
      todayBlocks,
      eveningBlocks,
      learningMinutesCapacity: capacity.learningCapacityMinutes,
      trackedStudyMinutes: capacity.studyTrackedMinutes,
      remainingFocusMinutes: capacity.remainingFocusMinutes,
    },
  };
}

export type CoachReplyMeta = {
  reply: string;
  speakText: string;
  provider: string;
  model?: string;
  latencyMs?: number;
  fellBack?: boolean;
  fallbackFrom?: string;
  fallbackReason?: string;
};

function coachTemperature(mode: CoachMode, channel: "text" | "voice") {
  if (mode === "conversation" && channel === "voice") return 0.75;
  if (mode === "conversation") return 0.7;
  return 0.55;
}

async function prepareCoachAiMessages(
  userId: string,
  workspaceId: string,
  history: CoachTurn[],
  mode: CoachMode,
  channel: "text" | "voice",
) {
  const context = await buildCoachContext(userId, workspaceId);
  const messages = buildCoachMessages(context, history, mode, channel);
  return { context, messages };
}

async function generateCoachReply(
  userId: string,
  workspaceId: string,
  history: CoachTurn[],
  mode: CoachMode,
  channel: "text" | "voice",
): Promise<CoachReplyMeta> {
  const { messages } = await prepareCoachAiMessages(userId, workspaceId, history, mode, channel);

  const result = await aiGenerate({
    taskType: "study-coach",
    userId,
    messages,
    maxTokens: 1100,
    temperature: coachTemperature(mode, channel),
  });

  const reply = normalizeCoachMarkdown(result.text);
  return {
    reply,
    speakText: speakTextFromCoachReply(reply, mode),
    provider: result.provider,
    model: result.model,
    latencyMs: result.latencyMs,
    fellBack: result.fellBack,
    fallbackFrom: result.fallbackFrom,
    fallbackReason: result.fallbackReason,
  };
}

export async function generateCoachReplyStream(
  userId: string,
  workspaceId: string,
  history: CoachTurn[],
  mode: CoachMode,
  channel: "text" | "voice",
  onToken: (chunk: string) => void,
): Promise<CoachReplyMeta> {
  const { messages } = await prepareCoachAiMessages(userId, workspaceId, history, mode, channel);
  const { aiGenerateStream } = await import("@/lib/ai/stream-generate");

  const result = await aiGenerateStream(
    {
      taskType: "study-coach",
      userId,
      messages,
      maxTokens: 1100,
      temperature: coachTemperature(mode, channel),
    },
    onToken,
  );

  const reply = normalizeCoachMarkdown(result.text);
  return {
    reply,
    speakText: speakTextFromCoachReply(reply, mode),
    provider: result.provider,
    model: result.model,
    latencyMs: result.latencyMs,
    fellBack: result.fellBack,
    fallbackFrom: result.fallbackFrom,
    fallbackReason: result.fallbackReason,
  };
}

export async function coachReply(
  userId: string,
  workspaceId: string,
  sessionId: string | undefined,
  message: string,
  options?: {
    topic?: string;
    mode?: CoachMode;
    channel?: "text" | "voice";
    persist?: boolean;
    history?: CoachTurn[];
  },
) {
  const topic = options?.topic;
  const mode = options?.mode ?? "plan";
  const channel = options?.channel ?? "text";
  const persist = options?.persist === true;

  if (!isAiConfigured()) throw new Error("AI not configured");

  let history: CoachTurn[];

  if (persist) {
    let session = sessionId
      ? await prisma.coachSession.findFirst({ where: { id: sessionId, userId } })
      : null;

    if (!session) {
      session = await prisma.coachSession.create({
        data: { userId, workspaceId, title: topic ?? "Study coach", topic: topic ?? null },
      });
    }

    await prisma.coachMessage.create({
      data: { sessionId: session.id, role: "USER", content: message },
    });

    const rows = await prisma.coachMessage.findMany({
      where: { sessionId: session.id },
      orderBy: { createdAt: "asc" },
      take: 24,
    });
    history = rows.map((m) => ({
      role: m.role as "USER" | "ASSISTANT",
      content: m.content,
    }));

    const { reply, speakText, provider, model, latencyMs, fellBack, fallbackFrom, fallbackReason } =
      await generateCoachReply(userId, workspaceId, history, mode, channel);

    await prisma.coachMessage.create({
      data: { sessionId: session.id, role: "ASSISTANT", content: reply },
    });

    return {
      sessionId: session.id,
      reply,
      speakText,
      provider,
      model,
      latencyMs,
      fellBack,
      fallbackFrom,
      fallbackReason,
      mode,
      saved: true,
    };
  }

  history = [...(options?.history ?? []), { role: "USER" as const, content: message }];
  const { reply, speakText, provider, model, latencyMs, fellBack, fallbackFrom, fallbackReason } =
    await generateCoachReply(userId, workspaceId, history, mode, channel);

  return {
    sessionId: undefined,
    reply,
    speakText,
    provider,
    model,
    latencyMs,
    fellBack,
    fallbackFrom,
    fallbackReason,
    mode,
    saved: false,
  };
}

export async function saveCoachSession(
  userId: string,
  workspaceId: string,
  data: { title?: string; topic?: string; messages: CoachTurn[] },
) {
  const title =
    data.title?.trim() ||
    data.messages.find((m) => m.role === "USER")?.content.slice(0, 80) ||
    "Coach chat";

  const session = await prisma.coachSession.create({
    data: {
      userId,
      workspaceId,
      title,
      topic: data.topic ?? null,
    },
  });

  await prisma.coachMessage.createMany({
    data: data.messages.map((m) => ({
      sessionId: session.id,
      role: m.role,
      content: m.content,
    })),
  });

  return { sessionId: session.id, title: session.title };
}

export function coachContextSummaryLine(context: CoachContext): string {
  const block = context.schedule.currentBlock?.label ?? context.schedule.nextBlock?.label ?? "No block";
  const tasks = context.tasksDueToday.length;
  const reminders = context.remindersNext.length;
  const net = context.finance.net;
  return `${context.clock.weekdayName} ${context.clock.localTime} · ${block} · ${tasks} tasks · ${reminders} reminders · month net ₹${net}`;
}