import "server-only";

import { addDays } from "date-fns";

import type { PlanDocumentKind } from "@prisma/client";

import { prisma } from "@/lib/prisma/client";
import type { z } from "zod";
import type { planIngestPreviewSchema } from "@/lib/life/schemas";

type Preview = z.infer<typeof planIngestPreviewSchema>;

const TX_OPTIONS = {
  maxWait: 20_000,
  timeout: 60_000,
} as const;

export async function applyPlanPreview(
  userId: string,
  workspaceId: string,
  preview: Preview,
  kind: PlanDocumentKind = "COMBINED",
) {
  return prisma.$transaction(
    async (tx) => {
      const applyRoutine =
        kind === "ROUTINE" || kind === "COMBINED"
          ? applyRoutineData(tx, userId, workspaceId, preview)
          : Promise.resolve();
      const applyStudy =
        kind === "STUDY" || kind === "COMBINED"
          ? applyStudyData(tx, userId, workspaceId, preview)
          : Promise.resolve();

      await applyRoutine;
      await applyStudy;

      return { applied: true, kind };
    },
    TX_OPTIONS,
  );
}

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

async function applyRoutineData(
  tx: Tx,
  userId: string,
  workspaceId: string,
  preview: Preview,
) {
  if (preview.scheduleBlocks?.length) {
    await tx.userScheduleProfile.upsert({
      where: {
        workspaceId_mode_label: {
          workspaceId,
          mode: "TARGET",
          label: "default",
        },
      },
      create: {
        userId,
        workspaceId,
        mode: "TARGET",
        label: "default",
        blocks: preview.scheduleBlocks,
      },
      update: { blocks: preview.scheduleBlocks },
    });
  }

  for (const routine of preview.routines ?? []) {
    const existing = await tx.routine.findFirst({
      where: { workspaceId, userId, title: routine.title },
    });
    if (existing) {
      await tx.routine.update({
        where: { id: existing.id },
        data: {
          frequency: routine.frequency ?? existing.frequency,
          weekdays: routine.weekdays ?? existing.weekdays,
          active: true,
        },
      });
    } else {
      await tx.routine.create({
        data: {
          userId,
          workspaceId,
          title: routine.title,
          frequency: routine.frequency ?? "DAILY",
          weekdays: routine.weekdays ?? [],
          active: true,
        },
      });
    }
  }
}

async function applyStudyData(tx: Tx, userId: string, workspaceId: string, preview: Preview) {
  for (const area of preview.lifeAreas ?? []) {
    await tx.lifeArea.upsert({
      where: { workspaceId_name: { workspaceId, name: area.name } },
      create: { userId, workspaceId, name: area.name },
      update: {},
    });
  }

  for (const goal of preview.goals ?? []) {
    let g = await tx.goal.findFirst({
      where: { workspaceId, userId, title: goal.title },
    });
    if (!g) {
      g = await tx.goal.create({
        data: {
          userId,
          workspaceId,
          title: goal.title,
          description: goal.description ?? null,
          priority: goal.priority ?? "MEDIUM",
          status: "ACTIVE",
        },
      });
    } else {
      await tx.goal.update({
        where: { id: g.id },
        data: {
          description: goal.description ?? g.description,
          priority: goal.priority ?? g.priority,
          status: "ACTIVE",
        },
      });
    }

    for (const ms of goal.milestones ?? []) {
      const exists = await tx.milestone.findFirst({
        where: { goalId: g.id, title: ms.title },
      });
      if (!exists) {
        await tx.milestone.create({
          data: {
            userId,
            goalId: g.id,
            title: ms.title,
            dueAt: ms.dueInDays ? addDays(new Date(), ms.dueInDays) : null,
            status: "PENDING",
          },
        });
      }
    }
  }

  const topics = preview.learningTopics ?? [];
  if (topics.length > 0) {
    const existing = await tx.course.findMany({
      where: { userId, title: { in: topics } },
      select: { title: true },
    });
    const existingTitles = new Set(existing.map((c) => c.title));
    const toCreate = topics.filter((t) => !existingTitles.has(t));
    if (toCreate.length > 0) {
      await tx.course.createMany({
        data: toCreate.map((title) => ({
          userId,
          title,
          status: "ACTIVE" as const,
        })),
      });
    }
  }
}