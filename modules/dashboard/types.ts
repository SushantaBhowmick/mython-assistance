import type { NoteSummary } from "@/modules/notes/types";
import type { ReminderSummary } from "@/modules/reminders/types";
import type { TaskSummary } from "@/modules/tasks/types";

export interface MusicContinue {
  videoId: string;
  title: string;
  channelTitle: string;
  thumbnailUrl: string;
  lastPlayedAt: string;
}

export interface ScheduleBlockView {
  label: string;
  start: string;
  end: string;
  kind: string;
  days?: number[];
}

export interface LifeDayCapacity {
  date: string;
  timeZone?: string;
  plannedMinutes: number;
  taskPlannedMinutes: number;
  schedulePlannedMinutes: number;
  trackedMinutes: number;
  studyTrackedMinutes?: number;
  taskTimeTrackedMinutes?: number;
  remainingCapacityMinutes: number;
  remainingFocusMinutes?: number;
  learningCapacityMinutes: number;
  focusCapacityMinutes: number;
  tasksCompletedToday: number;
  calendarBusyCount: number;
  todayBlocks: ScheduleBlockView[];
  currentBlock: ScheduleBlockView | null;
  nextBlock: ScheduleBlockView | null;
  progress: {
    overall: {
      activeGoals: number;
      milestonesDone: number;
      milestonesTotal: number;
      milestonePercent: number;
    };
    daily: {
      routinesDoneToday: number;
      routinesDueToday: number;
    };
  };
}

export interface DashboardSummary {
  greeting: string;
  focus: string | null;
  life?: {
    workspaceId: string;
    timezone: string;
    capacity: LifeDayCapacity;
    nextTask: TaskSummary | null;
    activeMilestones: Array<{ id: string; title: string; goalTitle: string; dueAt: string | null }>;
    routinesToday: Array<{ id: string; title: string; completedToday: boolean }>;
    calendarConflicts: Array<{ type: string; message: string }>;
    context?: {
      weather?: Record<string, unknown>;
      aqi?: Record<string, unknown>;
      news?: Record<string, unknown> & { items?: Array<{ title: string; link: string | null }> };
    };
  };
  counts: {
    tasksToday: number;
    tasksOverdue: number;
    notes: number;
    remindersUpcoming: number;
    bookmarks: number;
    learningActive: number;
    applicationsActive: number;
  };
  tasksToday: TaskSummary[];
  tasksOverdue: TaskSummary[];
  remindersNext: ReminderSummary[];
  notesRecent: NoteSummary[];
  notesPinned: NoteSummary[];
  musicContinue: MusicContinue | null;
  degraded?: boolean;
}
