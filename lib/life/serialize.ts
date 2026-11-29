import type {
  Goal,
  LifeArea,
  Milestone,
  Routine,
  RoutineLog,
  UserScheduleProfile,
  Workspace,
} from "@prisma/client";

export function serializeWorkspace(row: Workspace) {
  return {
    id: row.id,
    name: row.name,
    timezone: row.timezone,
    isDefault: row.isDefault,
    createdAt: row.createdAt.toISOString(),
  };
}

export function serializeScheduleProfile(row: UserScheduleProfile) {
  return {
    id: row.id,
    mode: row.mode,
    label: row.label,
    timezone: row.timezone,
    workdays: row.workdays,
    blocks: row.blocks,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function serializeLifeArea(row: LifeArea) {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    position: row.position,
  };
}

export function serializeGoal(row: Goal & { milestones?: Milestone[]; _count?: { milestones: number } }) {
  return {
    id: row.id,
    lifeAreaId: row.lifeAreaId,
    title: row.title,
    description: row.description,
    whyItMatters: row.whyItMatters,
    status: row.status,
    priority: row.priority,
    measurementType: row.measurementType,
    targetValue: row.targetValue,
    currentValue: row.currentValue,
    unit: row.unit,
    startDate: row.startDate?.toISOString() ?? null,
    targetDate: row.targetDate?.toISOString() ?? null,
    milestones: row.milestones?.map(serializeMilestone),
    milestoneCount: row._count?.milestones,
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function serializeMilestone(row: Milestone) {
  return {
    id: row.id,
    goalId: row.goalId,
    title: row.title,
    description: row.description,
    status: row.status,
    dueAt: row.dueAt?.toISOString() ?? null,
    position: row.position,
  };
}

export function serializeRoutine(row: Routine & { logs?: RoutineLog[] }) {
  const today = new Date().toISOString().slice(0, 10);
  const loggedToday = row.logs?.some(
    (l) => l.completed && l.date.toISOString().slice(0, 10) === today,
  );
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    frequency: row.frequency,
    weekdays: row.weekdays,
    weeklyTargetCount: row.weeklyTargetCount,
    targetMinutes: row.targetMinutes,
    active: row.active,
    completedToday: loggedToday ?? false,
  };
}