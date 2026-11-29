"use client";

import Link from "next/link";
import { AlertTriangle, CheckCircle2, Clock, Target } from "lucide-react";

import { Button } from "@/components/ui/button";
import { DayTaskSuggestions } from "@/components/life/DayTaskSuggestions";
import { ParentNudgeCard } from "@/components/life/ParentNudgeCard";
import { QuickTimeLog } from "@/components/life/QuickTimeLog";
import { RoutineQuickToggle } from "@/components/life/RoutineQuickToggle";
import { StudyLanePanel } from "@/components/life/StudyLanePanel";
import type { DashboardSummary } from "@/modules/dashboard/types";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function DashboardLifePanel({
  life,
  onRefresh,
}: {
  life: NonNullable<DashboardSummary["life"]>;
  onRefresh?: () => void;
}) {
  const { capacity, nextTask, activeMilestones, routinesToday, calendarConflicts, context } = life;
  const dayName = DAY_NAMES[new Date().getDay()];

  return (
    <section className="space-y-4 rounded-2xl border bg-card/60 p-5 backdrop-blur-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Life OS — today</h2>
          <p className="text-xs text-muted-foreground">{dayName} · {capacity.date}</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link href="/settings/life">Settings & guide</Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border bg-primary/5 p-3">
          <p className="text-xs font-medium uppercase text-muted-foreground">Today (daily)</p>
          <p className="mt-1 text-sm">
            Schedule: <strong>{capacity.schedulePlannedMinutes}m</strong> · Tasks:{" "}
            <strong>{capacity.taskPlannedMinutes}m</strong>
          </p>
          <p className="text-sm">
            Tracked: <strong>{capacity.trackedMinutes}m</strong>
            {capacity.trackedMinutes === 0 ? (
              <span className="text-amber-600/90"> — log time below</span>
            ) : null}{" "}
            · Routines {capacity.progress.daily.routinesDoneToday}/
            {capacity.progress.daily.routinesDueToday}
          </p>
          {(capacity.studyTrackedMinutes != null ||
            capacity.taskTimeTrackedMinutes != null) &&
            capacity.trackedMinutes > 0 && (
              <p className="text-xs text-muted-foreground">
                Study {capacity.studyTrackedMinutes ?? 0}m · Task time{" "}
                {capacity.taskTimeTrackedMinutes ?? 0}m
              </p>
            )}
          {capacity.currentBlock ? (
            <p className="mt-2 text-sm text-primary">
              Now: {capacity.currentBlock.label} ({capacity.currentBlock.start}–{capacity.currentBlock.end})
            </p>
          ) : capacity.nextBlock ? (
            <p className="mt-2 text-sm text-muted-foreground">
              Next: {capacity.nextBlock.label} at {capacity.nextBlock.start}
            </p>
          ) : capacity.todayBlocks.length === 0 ? (
            <p className="mt-2 text-sm text-amber-600/90">
              No blocks for today — upload routine under{" "}
              <Link href="/life/plan" className="underline">
                Life plan → Routine
              </Link>
            </p>
          ) : null}
        </div>
        <div className="rounded-xl border bg-muted/20 p-3">
          <p className="text-xs font-medium uppercase text-muted-foreground">Overall journey</p>
          <p className="mt-1 text-sm">
            Active goals: <strong>{capacity.progress.overall.activeGoals}</strong>
          </p>
          <p className="text-sm">
            Milestones: {capacity.progress.overall.milestonesDone}/
            {capacity.progress.overall.milestonesTotal} (
            {capacity.progress.overall.milestonePercent}%)
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat
          label="Planned (today)"
          hint="Open tasks (est.) + today’s schedule blocks — capped at 24h"
          value={`${capacity.plannedMinutes}m`}
          icon={Target}
        />
        <Stat
          label="Tracked (today)"
          hint="Study sessions + task timers"
          value={`${capacity.trackedMinutes}m`}
          icon={CheckCircle2}
        />
        <Stat
          label="Focus left"
          hint="Learning/personal capacity minus tracked"
          value={`${capacity.remainingFocusMinutes ?? capacity.remainingCapacityMinutes}m`}
          icon={Clock}
        />
      </div>

      <QuickTimeLog onLogged={onRefresh} />

      <DayTaskSuggestions />

      <ParentNudgeCard />

      <div className="rounded-xl border bg-background/40 p-3">
        <StudyLanePanel compact />
      </div>

      {capacity.todayBlocks.length > 0 && (
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Today&apos;s routine timeline
          </p>
          <ul className="mt-2 space-y-1">
            {capacity.todayBlocks.map((b, i) => (
              <li
                key={i}
                className={`flex justify-between rounded-lg border px-3 py-1.5 text-sm ${
                  capacity.currentBlock?.label === b.label && capacity.currentBlock?.start === b.start
                    ? "border-primary/50 bg-primary/10"
                    : "bg-background/40"
                }`}
              >
                <span>
                  {b.start}–{b.end} {b.label}
                </span>
                <span className="text-xs text-muted-foreground">{b.kind}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {nextTask && (
        <div className="rounded-xl border bg-background/60 p-3">
          <p className="text-xs uppercase tracking-wider text-muted-foreground">Next task</p>
          <p className="mt-1 font-medium">{nextTask.title}</p>
          <Button size="sm" className="mt-2" asChild>
            <Link href={`/tasks/${nextTask.id}`}>Open task</Link>
          </Button>
        </div>
      )}

      {activeMilestones.length > 0 && (
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Study milestones
          </p>
          <ul className="mt-2 space-y-1 text-sm">
            {activeMilestones.slice(0, 3).map((m) => (
              <li key={m.id} className="text-muted-foreground">
                <span className="text-foreground">{m.title}</span> — {m.goalTitle}
              </li>
            ))}
          </ul>
        </div>
      )}

      <RoutineQuickToggle routines={routinesToday} onUpdate={onRefresh} />

      {calendarConflicts.length > 0 && (
        <div className="flex gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <p className="text-muted-foreground">{calendarConflicts[0]?.message}</p>
        </div>
      )}

      {Boolean(context?.weather) && (
        <p className="text-sm text-muted-foreground">
          Weather: {String((context?.weather as { temperatureC?: number }).temperatureC ?? "—")}°C
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" asChild>
          <Link href="/life/coach">Coach — what to study now?</Link>
        </Button>
        <Button variant="secondary" size="sm" asChild>
          <Link href="/life/plan">Plans & uploads</Link>
        </Button>
        <Button variant="secondary" size="sm" asChild>
          <Link href="/life/study">Study hub</Link>
        </Button>
      </div>
    </section>
  );
}

function Stat({
  label,
  hint,
  value,
  icon: Icon,
}: {
  label: string;
  hint?: string;
  value: string;
  icon: typeof Clock;
}) {
  return (
    <div className="rounded-xl border bg-background/50 p-3">
      <div className="flex items-center gap-2 text-muted-foreground">
        <Icon className="size-4" />
        <span className="text-xs uppercase tracking-wider">{label}</span>
      </div>
      <p className="mt-1 text-xl font-semibold tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{hint}</p>}
    </div>
  );
}