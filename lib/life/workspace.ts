import "server-only";

import { prisma, withPrismaRetry } from "@/lib/prisma/client";

export async function ensureDefaultWorkspace(userId: string) {
  const existing = await prisma.workspace.findFirst({
    where: { userId, isDefault: true },
  });
  if (existing) return existing;

  return withPrismaRetry(() =>
    prisma.workspace.create({
      data: {
        userId,
        name: "Personal",
        isDefault: true,
        timezone: "Asia/Kolkata",
      },
    }),
  );
}

export async function getActiveWorkspace(userId: string) {
  const prefs = await prisma.userLifePreferences.findUnique({ where: { userId } });
  if (prefs?.activeWorkspaceId) {
    const ws = await prisma.workspace.findFirst({
      where: { id: prefs.activeWorkspaceId, userId },
    });
    if (ws) return ws;
  }
  return ensureDefaultWorkspace(userId);
}

export async function setActiveWorkspace(userId: string, workspaceId: string) {
  const ws = await prisma.workspace.findFirst({ where: { id: workspaceId, userId } });
  if (!ws) throw new Error("Workspace not found");

  await prisma.userLifePreferences.upsert({
    where: { userId },
    create: { userId, activeWorkspaceId: workspaceId, timezone: ws.timezone },
    update: { activeWorkspaceId: workspaceId },
  });
  return ws;
}

export async function listWorkspaces(userId: string) {
  await ensureDefaultWorkspace(userId);
  return prisma.workspace.findMany({
    where: { userId },
    orderBy: [{ isDefault: "desc" }, { name: "asc" }],
  });
}

export async function createWorkspace(userId: string, name: string, timezone?: string) {
  const trimmed = name.trim();
  if (!trimmed) throw new Error("Name required");
  return prisma.workspace.create({
    data: {
      userId,
      name: trimmed,
      timezone: timezone?.trim() || "Asia/Kolkata",
      isDefault: false,
    },
  });
}