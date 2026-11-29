import "server-only";

import { aiGenerate, isAiConfigured } from "@/lib/ai";
import { loadTodayCapacity } from "@/lib/life/capacity";
import { buildCoachPrompt, type CoachMode } from "@/lib/life/coach-prompt";
import {
  normalizeCoachMarkdown,
  speakTextFromCoachReply,
} from "@/lib/life/coach-speech";
import { prisma } from "@/lib/prisma/client";

function parseHm(hm: string): number {
  const [h, m] = hm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

export type CoachContext = {
  goals: { title: string; milestones: string[] }[];
  studyMinutesToday: number;
  recentProblems: { title: string; result: string | null; topic: string | null }[];
  schedule: {
    date: string;
    currentBlock: { label: string; start: string; end: string } | null;
    nextBlock: { label: string; start: string; end: string } | null;
    eveningBlocks: { label: string; start: string; end: string; kind: string }[];
    learningMinutesCapacity: number;
  };
};

export type CoachTurn = { role: "USER" | "ASSISTANT"; content: string };

export async function buildCoachContext(userId: string, workspaceId: string): Promise<CoachContext> {
  const [goals, sessionsToday, attempts, capacity] = await Promise.all([
    prisma.goal.findMany({
      where: { userId, workspaceId, status: "ACTIVE" },
      include: { milestones: { where: { status: { not: "DONE" } }, take: 5 } },
      take: 5,
    }),
    prisma.studySession.aggregate({
      where: {
        userId,
        studiedAt: { gte: new Date(new Date().toISOString().slice(0, 10)) },
      },
      _sum: { minutes: true },
    }),
    prisma.problemAttempt.findMany({
      where: { userId, workspaceId },
      orderBy: { attemptedAt: "desc" },
      take: 5,
    }),
    loadTodayCapacity(userId, workspaceId),
  ]);

  const eveningBlocks = capacity.todayBlocks
    .filter((b) => parseHm(b.start) >= 17 * 60 || b.kind === "learning")
    .map((b) => ({
      label: b.label,
      start: b.start,
      end: b.end,
      kind: b.kind,
    }));

  return {
    goals: goals.map((g) => ({
      title: g.title,
      milestones: g.milestones.map((m) => m.title),
    })),
    studyMinutesToday: sessionsToday._sum.minutes ?? 0,
    recentProblems: attempts.map((a) => ({
      title: a.title,
      result: a.result,
      topic: a.topic,
    })),
    schedule: {
      date: capacity.date,
      currentBlock: capacity.currentBlock,
      nextBlock: capacity.nextBlock,
      eveningBlocks,
      learningMinutesCapacity: capacity.learningCapacityMinutes,
    },
  };
}

async function generateCoachReply(
  userId: string,
  workspaceId: string,
  history: CoachTurn[],
  mode: CoachMode,
  channel: "text" | "voice",
) {
  const context = await buildCoachContext(userId, workspaceId);
  const prompt = buildCoachPrompt(context, history, mode, channel);

  const result = await aiGenerate({
    taskType: "study-coach",
    userId,
    prompt,
    maxTokens: 900,
    temperature: mode === "conversation" ? 0.65 : 0.5,
  });

  const reply = normalizeCoachMarkdown(result.text);
  return { reply, speakText: speakTextFromCoachReply(reply), provider: result.provider };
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
      take: 20,
    });
    history = rows.map((m) => ({
      role: m.role as "USER" | "ASSISTANT",
      content: m.content,
    }));

    const { reply, speakText, provider } = await generateCoachReply(
      userId,
      workspaceId,
      history,
      mode,
      channel,
    );

    await prisma.coachMessage.create({
      data: { sessionId: session.id, role: "ASSISTANT", content: reply },
    });

    return {
      sessionId: session.id,
      reply,
      speakText,
      provider,
      mode,
      saved: true,
    };
  }

  history = [...(options?.history ?? []), { role: "USER" as const, content: message }];
  const { reply, speakText, provider } = await generateCoachReply(
    userId,
    workspaceId,
    history,
    mode,
    channel,
  );

  return {
    sessionId: undefined,
    reply,
    speakText,
    provider,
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