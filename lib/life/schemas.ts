import { z } from "zod";

export const scheduleBlockSchema = z.object({
  id: z.string().optional(),
  label: z.string().min(1).max(80),
  start: z.string().regex(/^\d{2}:\d{2}$/),
  end: z.string().regex(/^\d{2}:\d{2}$/),
  kind: z
    .enum(["work", "commute", "gym", "meal", "sleep", "learning", "personal", "unavailable"])
    .default("personal"),
  days: z.array(z.number().int().min(0).max(6)).optional(),
});

export const updateScheduleProfileSchema = z.object({
  mode: z.enum(["ACTUAL", "TARGET"]),
  timezone: z.string().min(1).max(64).optional(),
  workdays: z.array(z.number().int().min(0).max(6)).min(1).max(7).optional(),
  blocks: z.array(scheduleBlockSchema).max(40),
});

export const createLifeAreaSchema = z.object({
  name: z.string().trim().min(1).max(80),
  color: z.string().max(32).optional().nullable(),
});

export const createGoalSchema = z.object({
  lifeAreaId: z.string().optional().nullable(),
  title: z.string().trim().min(1).max(200),
  description: z.string().max(10000).optional().nullable(),
  whyItMatters: z.string().max(5000).optional().nullable(),
  status: z.enum(["DRAFT", "ACTIVE", "PAUSED", "COMPLETED", "ARCHIVED"]).optional(),
  priority: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),
  measurementType: z
    .enum(["NUMBER", "PERCENTAGE", "CHECKLIST", "MILESTONE", "QUALITATIVE"])
    .optional(),
  targetValue: z.number().optional().nullable(),
  currentValue: z.number().optional().nullable(),
  unit: z.string().max(40).optional().nullable(),
  startDate: z.string().datetime({ offset: true }).optional().nullable(),
  targetDate: z.string().datetime({ offset: true }).optional().nullable(),
});

export const updateGoalSchema = createGoalSchema.partial();

export const createMilestoneSchema = z.object({
  goalId: z.string(),
  title: z.string().trim().min(1).max(200),
  description: z.string().max(5000).optional().nullable(),
  dueAt: z.string().datetime({ offset: true }).optional().nullable(),
  status: z.enum(["PENDING", "IN_PROGRESS", "DONE", "SKIPPED"]).optional(),
});

export const createRoutineSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(5000).optional().nullable(),
  frequency: z.enum(["DAILY", "WEEKDAYS", "WEEKLY", "CUSTOM"]).optional(),
  weekdays: z.array(z.number().int().min(0).max(6)).optional(),
  weeklyTargetCount: z.number().int().min(1).max(14).optional().nullable(),
  targetMinutes: z.number().int().min(1).max(600).optional().nullable(),
});

export const routineLogSchema = z.object({
  routineId: z.string(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  completed: z.boolean().optional(),
  minutes: z.number().int().min(0).max(600).optional().nullable(),
  note: z.string().max(2000).optional().nullable(),
});

export const taskTimeEntrySchema = z.object({
  taskId: z.string(),
  minutes: z.number().int().min(1).max(24 * 60),
  note: z.string().max(2000).optional().nullable(),
  manual: z.boolean().optional(),
});

export const skipTaskSchema = z.object({
  reason: z.string().max(2000).optional().nullable(),
});

export const dailyReviewSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  plannedMinutes: z.number().int().min(0).optional().nullable(),
  actualMinutes: z.number().int().min(0).optional().nullable(),
  winNote: z.string().max(5000).optional().nullable(),
  missReason: z.string().max(5000).optional().nullable(),
  moodRating: z.number().int().min(1).max(5).optional().nullable(),
});

export const lifePreferencesSchema = z.object({
  timezone: z.string().min(1).max(64).optional(),
  dashboardLayout: z.record(z.string(), z.boolean()).optional(),
  aiFinanceEnabled: z.boolean().optional(),
  aiNotesEnabled: z.boolean().optional(),
  locationEnabled: z.boolean().optional(),
  manualCity: z.string().max(120).optional().nullable(),
  newsTopics: z.array(z.string().max(40)).max(20).optional(),
  weatherEnabled: z.boolean().optional(),
  aqiEnabled: z.boolean().optional(),
  coachAutoSpeak: z.boolean().optional(),
  coachSpeechLang: z.string().max(16).optional(),
  coachVoiceInput: z.boolean().optional(),
  coachSpeechRate: z.number().min(0.5).max(2).optional(),
  coachMicMode: z.enum(["auto_send", "compose_send", "hold_to_talk"]).optional(),
  coachSpeechVoiceStyle: z
    .enum([
      "default",
      "female",
      "female_warm",
      "female_clear",
      "male_warm",
      "male_clear",
      "narrator",
      "indian_female",
      "indian_male",
    ])
    .optional(),
});

export const planIngestPreviewSchema = z.object({
  scheduleBlocks: z.array(scheduleBlockSchema).optional(),
  lifeAreas: z.array(z.object({ name: z.string() })).optional(),
  goals: z
    .array(
      z.object({
        title: z.string(),
        description: z.string().optional(),
        priority: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),
        milestones: z.array(z.object({ title: z.string(), dueInDays: z.number().optional() })).optional(),
      }),
    )
    .optional(),
  learningTopics: z.array(z.string()).optional(),
  routines: z
    .array(
      z.object({
        title: z.string(),
        frequency: z.enum(["DAILY", "WEEKDAYS", "WEEKLY", "CUSTOM"]).optional(),
        weekdays: z.array(z.number()).optional(),
      }),
    )
    .optional(),
});

const coachTurnSchema = z.object({
  role: z.enum(["USER", "ASSISTANT"]),
  content: z.string().max(20_000),
});

export const coachMessageSchema = z.object({
  sessionId: z.string().optional(),
  message: z.string().trim().min(1).max(8000),
  topic: z.string().max(200).optional(),
  mode: z.enum(["plan", "conversation", "practice"]).optional(),
  channel: z.enum(["text", "voice"]).optional(),
  persist: z.boolean().optional().default(false),
  history: z.array(coachTurnSchema).max(40).optional(),
});

export const coachSaveSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  topic: z.string().max(200).optional(),
  messages: z.array(coachTurnSchema).min(1).max(80),
});

export const createWorkspaceSchema = z.object({
  name: z.string().trim().min(1).max(80),
  timezone: z.string().max(64).optional(),
});