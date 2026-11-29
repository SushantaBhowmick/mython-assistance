export type TaskStatus = "TODO" | "IN_PROGRESS" | "DONE" | "CANCELLED" | "SKIPPED";
export type TaskSource = "MANUAL" | "PLAN" | "AI" | "ROUTINE" | "CALENDAR";
export type TaskPriority = "LOW" | "MEDIUM" | "HIGH";

export interface TaskSummary {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueAt: string | null;
  completedAt: string | null;
  projectTag: string | null;
  workspaceId: string | null;
  lifeAreaId: string | null;
  goalId: string | null;
  milestoneId: string | null;
  estimatedMinutes: number | null;
  actualMinutes: number | null;
  source: TaskSource;
  skippedAt: string | null;
  skipReason: string | null;
  createdAt: string;
  updatedAt: string;
  overdue?: boolean;
}

export interface TaskDetail extends TaskSummary {}
