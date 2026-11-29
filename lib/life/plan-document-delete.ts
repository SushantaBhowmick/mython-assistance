import "server-only";

import type { PlanDocumentKind } from "@prisma/client";
import { prisma } from "@/lib/prisma/client";

export async function wipeAppliedForKind(
  userId: string,
  workspaceId: string,
  kind: PlanDocumentKind,
) {
  if (kind === "ROUTINE" || kind === "COMBINED") {
    await prisma.userScheduleProfile.updateMany({
      where: { workspaceId },
      data: { blocks: [] },
    });
    await prisma.routine.deleteMany({ where: { userId, workspaceId } });
  }
  if (kind === "STUDY" || kind === "COMBINED") {
    await prisma.milestone.deleteMany({
      where: { userId, goal: { workspaceId } },
    });
    await prisma.goal.deleteMany({ where: { userId, workspaceId } });
    await prisma.course.deleteMany({ where: { userId } });
  }
}