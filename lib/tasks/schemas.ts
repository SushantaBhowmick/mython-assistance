import { z } from "zod";

const taskStatus = z.enum(["TODO", "IN_PROGRESS", "DONE", "CANCELLED", "SKIPPED"]);
const taskPriority = z.enum(["LOW", "MEDIUM", "HIGH"]);

const dueAtSchema = z
  .string()
  .datetime({ offset: true })
  .optional()
  .nullable()
  .or(z.literal("").transform(() => null));

export const createTaskSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  description: z.string().max(10_000).optional().nullable(),
  status: taskStatus.optional().default("TODO"),
  priority: taskPriority.optional().default("MEDIUM"),
  dueAt: dueAtSchema,
  projectTag: z.string().trim().max(80).optional().nullable(),
  workspaceId: z.string().optional().nullable(),
  lifeAreaId: z.string().optional().nullable(),
  goalId: z.string().optional().nullable(),
  milestoneId: z.string().optional().nullable(),
  estimatedMinutes: z.number().int().min(0).max(24 * 60).optional().nullable(),
  actualMinutes: z.number().int().min(0).max(24 * 60).optional().nullable(),
  source: z.enum(["MANUAL", "PLAN", "AI", "ROUTINE", "CALENDAR"]).optional(),
});

export const updateTaskSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().max(10_000).optional().nullable(),
  status: taskStatus.optional(),
  priority: taskPriority.optional(),
  dueAt: dueAtSchema,
  projectTag: z.string().trim().max(80).optional().nullable(),
  workspaceId: z.string().optional().nullable(),
  lifeAreaId: z.string().optional().nullable(),
  goalId: z.string().optional().nullable(),
  milestoneId: z.string().optional().nullable(),
  estimatedMinutes: z.number().int().min(0).max(24 * 60).optional().nullable(),
  actualMinutes: z.number().int().min(0).max(24 * 60).optional().nullable(),
  source: z.enum(["MANUAL", "PLAN", "AI", "ROUTINE", "CALENDAR"]).optional(),
});

export const listTasksQuerySchema = z.object({
  filter: z.enum(["all", "today", "upcoming", "done", "overdue"]).optional().default("all"),
  q: z.string().trim().max(100).optional(),
});
