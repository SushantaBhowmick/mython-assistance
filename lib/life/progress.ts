import "server-only";

import { prisma } from "@/lib/prisma/client";

export async function loadLifeProgress(userId: string, workspaceId: string) {
  const [milestoneTotal, milestoneDone, activeGoals, routinesDoneToday, routineTotal] =
    await Promise.all([
      prisma.milestone.count({
        where: {
          userId,
          goal: { workspaceId, status: "ACTIVE" },
          status: { not: "SKIPPED" },
        },
      }),
      prisma.milestone.count({
        where: {
          userId,
          goal: { workspaceId, status: "ACTIVE" },
          status: "DONE",
        },
      }),
      prisma.goal.count({
        where: { userId, workspaceId, status: "ACTIVE" },
      }),
      prisma.routineLog.count({
        where: {
          userId,
          completed: true,
          date: new Date(new Date().toISOString().slice(0, 10)),
          routine: { workspaceId, active: true },
        },
      }),
      prisma.routine.count({
        where: { userId, workspaceId, active: true },
      }),
    ]);

  return {
    overall: {
      activeGoals,
      milestonesDone: milestoneDone,
      milestonesTotal: milestoneTotal,
      milestonePercent: milestoneTotal > 0 ? Math.round((milestoneDone / milestoneTotal) * 100) : 0,
    },
    daily: {
      routinesDoneToday,
      routinesDueToday: routineTotal,
    },
  };
}