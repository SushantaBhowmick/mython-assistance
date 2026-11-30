"use client";

import {
  Bell,
  Bookmark,
  BookOpen,
  Brain,
  ListTodo,
  Music2,
  Newspaper,
  Plus,
  StickyNote,
  AlertTriangle,
  ArrowRight,
  Sparkles,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { ContinueMusicWidget } from "@/components/dashboard/ContinueMusicWidget";
import { DashboardLifePanel } from "@/components/life/DashboardLifePanel";
import { DashboardEnvironmentChips } from "@/components/dashboard/DashboardEnvironmentChips";
import { DashboardFocus } from "@/components/dashboard/DashboardFocus";
import { DashboardNewsTeaser } from "@/components/dashboard/DashboardNewsTeaser";
import { DashboardTodayTaskRow } from "@/components/dashboard/DashboardTodayTaskRow";
import { greetingForLocalHour } from "@/lib/dashboard/greeting";
import {
  DEFAULT_LIFE_TIMEZONE,
  formatDateInTimeZone,
  formatTimeInTimeZone,
  getHourInTimeZone,
} from "@/lib/datetime/timezone";
import { CommandPaletteTrigger } from "@/components/shell/CommandPaletteTrigger";
import { ServiceCard } from "@/components/shell/ServiceCard";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { DashboardSummary } from "@/modules/dashboard/types";
import type { TaskSummary } from "@/modules/tasks/types";
import { PERSONAL_SERVICES } from "@/lib/services/registry";
import { cn } from "@/lib/utils";

function StatCard({
  label,
  value,
  href,
  icon: Icon,
  accent,
}: {
  label: string;
  value: number;
  href: string;
  icon: typeof ListTodo;
  accent: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group relative overflow-hidden rounded-2xl border bg-card/60 p-4 shadow-sm backdrop-blur-sm transition-all hover:border-primary/30 hover:shadow-md",
      )}
    >
      <div
        className={cn(
          "pointer-events-none absolute inset-0 bg-gradient-to-br opacity-50 transition-opacity group-hover:opacity-80",
          accent,
        )}
        aria-hidden
      />
      <div className="relative flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {label}
          </p>
          <p className="mt-1 text-3xl font-semibold tabular-nums">{value}</p>
        </div>
        <Icon className="size-8 text-primary/80" />
      </div>
    </Link>
  );
}

type LifeContextPayload = NonNullable<NonNullable<DashboardSummary["life"]>["context"]>;

export function DashboardHome() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [lifeContext, setLifeContext] = useState<LifeContextPayload | null>(null);
  const [contextConfigured, setContextConfigured] = useState<boolean | undefined>(undefined);
  const [dashTasks, setDashTasks] = useState<TaskSummary[]>([]);

  async function reload() {
    try {
      const response = await fetch("/api/dashboard/summary", { cache: "no-store" });
      if (!response.ok) {
        setSummary(null);
        return;
      }
      const text = await response.text();
      if (!text.trim()) {
        setSummary(null);
        return;
      }
      setSummary(JSON.parse(text) as DashboardSummary);
    } catch {
      setSummary(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    reload();
  }, []);

  useEffect(() => {
    if (!summary) {
      setDashTasks([]);
      return;
    }
    setDashTasks([...summary.tasksOverdue, ...summary.tasksToday].slice(0, 6));
  }, [summary]);

  useEffect(() => {
    let cancelled = false;

    async function loadContext() {
      try {
        const response = await fetch("/api/dashboard/context", { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as {
          configured?: boolean;
          context?: LifeContextPayload;
        };
        if (cancelled) return;
        setContextConfigured(Boolean(data.configured));
        if (data.context) setLifeContext(data.context);
      } catch {
        if (!cancelled) setContextConfigured(false);
      }
    }

    void loadContext();
    return () => {
      cancelled = true;
    };
  }, []);

  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const lifeTimeZone = summary?.life?.timezone ?? DEFAULT_LIFE_TIMEZONE;

  const greeting = useMemo(
    () => greetingForLocalHour(getHourInTimeZone(now, lifeTimeZone)),
    [now, lifeTimeZone],
  );
  const dateLine = useMemo(() => formatDateInTimeZone(now, lifeTimeZone), [now, lifeTimeZone]);
  const clockLine = useMemo(() => formatTimeInTimeZone(now, lifeTimeZone), [now, lifeTimeZone]);

  const envConfigured = contextConfigured;

  const serviceIds = PERSONAL_SERVICES.filter((s) => s.id !== "dashboard").map(
    (s) => s.id,
  );

  const pinnedNotes = summary?.notesPinned ?? [];
  const recentNotes = summary
    ? summary.notesRecent
        .filter((n) => !pinnedNotes.some((p) => p.id === n.id))
        .slice(0, 3)
    : [];

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-2xl border bg-card/60 p-5 shadow-sm backdrop-blur-md sm:p-8">
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-emerald-500/5"
          aria-hidden
        />
        <div className="relative space-y-3">
          <div className="flex items-center justify-between gap-3">
            {loading ? (
              <Skeleton className="h-9 w-40" />
            ) : (
              <h1 className="min-w-0 truncate text-2xl font-semibold tracking-tight sm:text-3xl">
                {greeting}
              </h1>
            )}
            <CommandPaletteTrigger compact className="shrink-0" />
          </div>

          {loading ? (
            <Skeleton className="h-4 w-56" />
          ) : (
            <p className="text-sm leading-snug text-muted-foreground">
              <span>{dateLine}</span>
              <span className="mx-1.5 text-muted-foreground/40">·</span>
              <span className="tabular-nums text-foreground">{clockLine}</span>
              <span className="mt-0.5 block text-xs sm:mt-0 sm:inline sm:ml-1.5">
                ({lifeTimeZone.replace("_", " ")})
              </span>
            </p>
          )}

          {!loading && summary && (
            <DashboardFocus
              initialFocus={summary.focus}
              onUpdated={(focus) => setSummary((s) => (s ? { ...s, focus } : s))}
            />
          )}

          <div className="pt-0.5">
            {loading ? (
              <Skeleton className="h-8 w-full max-w-xs rounded-full" />
            ) : envConfigured === undefined ? (
              <Skeleton className="h-8 w-48 rounded-full" />
            ) : (
              <DashboardEnvironmentChips
                align="start"
                weather={
                  lifeContext?.weather as
                    | { temperatureC?: number; weatherCode?: number; precipitation?: number }
                    | undefined
                }
                aqi={lifeContext?.aqi as { usAqi?: number; pm25?: number } | undefined}
                configured={envConfigured}
              />
            )}
          </div>

          {!loading && (
          <div className="relative mt-5 flex flex-wrap gap-2">
            <Button asChild size="sm" variant="secondary">
              <Link href="/tasks/new">
                <Plus className="size-4" />
                Task
              </Link>
            </Button>
            <Button asChild size="sm" variant="secondary">
              <Link href="/notes/new">
                <Plus className="size-4" />
                Note
              </Link>
            </Button>
            <Button asChild size="sm" variant="secondary">
              <Link href="/bookmarks">
                <Bookmark className="size-4" />
                Bookmark
              </Link>
            </Button>
            <Button asChild size="sm" variant="secondary">
              <Link href="/music">
                <Music2 className="size-4" />
                Music
              </Link>
            </Button>
            <Button
              asChild
              size="sm"
              className="border-primary/50 bg-primary/15 text-primary shadow-sm hover:bg-primary/25"
            >
              <Link href="/news">
                <Newspaper className="size-4" />
                News
              </Link>
            </Button>
          </div>
        )}
        </div>
      </section>

      {!loading && <DashboardNewsTeaser />}

      {!loading && summary?.life && (
        <DashboardLifePanel life={summary.life} onRefresh={() => void reload()} />
      )}

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
      ) : summary ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <StatCard
            label="Due today"
            value={summary.counts.tasksToday}
            href="/tasks?filter=today"
            icon={ListTodo}
            accent="from-sky-500/20 to-blue-500/10"
          />
          <StatCard
            label="Overdue"
            value={summary.counts.tasksOverdue}
            href="/tasks?filter=overdue"
            icon={AlertTriangle}
            accent="from-rose-500/20 to-orange-500/10"
          />
          <StatCard
            label="Notes"
            value={summary.counts.notes}
            href="/notes"
            icon={StickyNote}
            accent="from-amber-500/20 to-orange-500/10"
          />
          <StatCard
            label="Alerts"
            value={summary.counts.remindersUpcoming}
            href="/reminders"
            icon={Bell}
            accent="from-violet-500/20 to-fuchsia-500/10"
          />
          <StatCard
            label="Courses"
            value={summary.counts.learningActive}
            href="/learning"
            icon={BookOpen}
            accent="from-indigo-500/20 to-violet-500/10"
          />
          <StatCard
            label="Applications"
            value={summary.counts.applicationsActive}
            href="/career"
            icon={Brain}
            accent="from-cyan-500/20 to-sky-500/10"
          />
        </div>
      ) : null}

      {!loading && summary?.musicContinue && (
        <section className="space-y-3 rounded-2xl border bg-card/50 p-5 backdrop-blur-sm">
          <h2 className="text-sm font-medium uppercase tracking-wider text-muted-foreground">
            Continue listening
          </h2>
          <ContinueMusicWidget track={summary.musicContinue} />
        </section>
      )}

      {!loading && summary && pinnedNotes.length > 0 && (
        <section className="space-y-4 rounded-2xl border border-primary/20 bg-card/50 p-5 backdrop-blur-sm">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-medium uppercase tracking-wider text-muted-foreground">
              <StickyNote className="size-4 text-primary" />
              Pinned notes
            </h2>
            <Button asChild variant="ghost" size="sm">
              <Link href="/notes?pinned=1">View all</Link>
            </Button>
          </div>
          <ul className="space-y-2">
            {pinnedNotes.map((note) => (
              <li key={note.id}>
                <Link
                  href={`/notes/${note.id}`}
                  className="flex items-center justify-between gap-2 rounded-lg border border-primary/15 bg-background/60 px-3 py-2 text-sm transition-colors hover:bg-accent/50"
                >
                  <span className="truncate font-medium">{note.title}</span>
                  <span className="shrink-0 text-xs text-primary">Pinned</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!loading && summary && recentNotes.length > 0 && (
        <section className="space-y-4 rounded-2xl border bg-card/50 p-5 backdrop-blur-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium uppercase tracking-wider text-muted-foreground">
              Recent notes
            </h2>
            <Button asChild variant="ghost" size="sm">
              <Link href="/notes">View all</Link>
            </Button>
          </div>
          <ul className="space-y-2">
            {recentNotes.map((note) => (
              <li key={note.id}>
                <Link
                  href={`/notes/${note.id}`}
                  className="flex items-center justify-between gap-2 rounded-lg border bg-background/60 px-3 py-2 text-sm transition-colors hover:bg-accent/50"
                >
                  <span className="truncate font-medium">{note.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {dashTasks.length > 0 && (
        <section className="space-y-4 rounded-2xl border bg-card/50 p-5 backdrop-blur-sm">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-medium uppercase tracking-wider text-muted-foreground">
              <Sparkles className="size-4 text-primary" />
              Due tasks
            </h2>
            <Button asChild variant="ghost" size="sm">
              <Link href="/tasks">
                All tasks
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
          <ul className="space-y-2">
            {dashTasks.map((task) => (
              <li key={task.id}>
                <DashboardTodayTaskRow
                  task={task}
                  onDone={(id) => {
                    setDashTasks((prev) => prev.filter((t) => t.id !== id));
                    setSummary((s) =>
                      s
                        ? {
                            ...s,
                            counts: {
                              ...s.counts,
                              tasksToday: Math.max(
                                0,
                                s.counts.tasksToday - (task.overdue ? 0 : 1),
                              ),
                              tasksOverdue: Math.max(
                                0,
                                s.counts.tasksOverdue - (task.overdue ? 1 : 0),
                              ),
                            },
                          }
                        : s,
                    );
                  }}
                  onRestore={(restored) => {
                    setDashTasks((prev) =>
                      [...prev, restored].sort((a, b) => {
                        if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
                        return 0;
                      }),
                    );
                  }}
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      {!loading && summary && summary.remindersNext.length > 0 && (
        <section className="space-y-4 rounded-2xl border bg-card/50 p-5 backdrop-blur-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium uppercase tracking-wider text-muted-foreground">
              Next reminders
            </h2>
            <Button asChild variant="ghost" size="sm">
              <Link href="/reminders">View all</Link>
            </Button>
          </div>
          <ul className="space-y-2">
            {summary.remindersNext.map((r) => (
              <li
                key={r.id}
                className="flex items-center justify-between gap-2 rounded-lg border bg-background/60 px-3 py-2 text-sm"
              >
                <span className="truncate">{r.title}</span>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {new Date(r.effectiveAt).toLocaleString(undefined, {
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-4">
        <h2 className="text-sm font-medium uppercase tracking-wider text-muted-foreground">
          Services
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {serviceIds.map((id) => (
            <ServiceCard key={id} serviceId={id} />
          ))}
        </div>
      </section>

      {!loading && summary && summary.counts.bookmarks > 0 && (
        <Link
          href="/bookmarks"
          className="flex items-center justify-between rounded-2xl border border-dashed bg-muted/20 px-5 py-4 text-sm transition-colors hover:bg-muted/30"
        >
          <span className="flex items-center gap-2 text-muted-foreground">
            <Bookmark className="size-4" />
            {summary.counts.bookmarks} saved links
          </span>
          <ArrowRight className="size-4 text-primary" />
        </Link>
      )}

      {!loading && summary && (
        <Link
          href="/finance"
          className="flex items-center justify-between rounded-2xl border bg-card/40 px-5 py-4 text-sm transition-colors hover:bg-card/60"
        >
          <span className="flex items-center gap-2 text-muted-foreground">
            <Wallet className="size-4" />
            Finance — track expenses & income
          </span>
          <ArrowRight className="size-4 text-primary" />
        </Link>
      )}
    </div>
  );
}