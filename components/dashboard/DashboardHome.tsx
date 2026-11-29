"use client";

import {
  Bell,
  Bookmark,
  BookOpen,
  Brain,
  ListTodo,
  Music2,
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
import { formatDashboardDate, greetingForLocalHour } from "@/lib/dashboard/greeting";
import { CommandPaletteTrigger } from "@/components/shell/CommandPaletteTrigger";
import { ServiceCard } from "@/components/shell/ServiceCard";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { DashboardSummary } from "@/modules/dashboard/types";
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

export function DashboardHome() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);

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

  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const greeting = useMemo(() => greetingForLocalHour(now.getHours()), [now]);
  const dateLine = useMemo(() => formatDashboardDate(now), [now]);
  const lifeContext = summary?.life?.context;
  const envConfigured = !summary?.life
    ? undefined
    : Boolean(lifeContext?.weather) || Boolean(lifeContext?.aqi);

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
      <section className="relative overflow-hidden rounded-2xl border bg-card/60 p-6 shadow-sm backdrop-blur-md sm:p-8">
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-emerald-500/5"
          aria-hidden
        />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            {loading ? (
              <Skeleton className="h-9 w-48" />
            ) : (
              <>
                <h1 className="text-3xl font-semibold tracking-tight">{greeting}</h1>
                <p className="mt-0.5 text-sm text-muted-foreground">{dateLine}</p>
              </>
            )}
            {!loading && summary && (
              <DashboardFocus
                initialFocus={summary.focus}
                onUpdated={(focus) => setSummary((s) => (s ? { ...s, focus } : s))}
              />
            )}
          </div>
          <div className="flex w-full flex-col items-stretch gap-2 sm:w-auto sm:items-end">
            {loading ? (
              <Skeleton className="h-8 w-40 rounded-full" />
            ) : (
              <DashboardEnvironmentChips
                weather={
                  lifeContext?.weather as
                    | { temperatureC?: number; weatherCode?: number; precipitation?: number }
                    | undefined
                }
                aqi={lifeContext?.aqi as { usAqi?: number; pm25?: number } | undefined}
                configured={envConfigured}
              />
            )}
            <div className="flex justify-end">
              <CommandPaletteTrigger />
            </div>
          </div>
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
          </div>
        )}
      </section>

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

      {!loading && summary && (summary.tasksToday.length > 0 || summary.tasksOverdue.length > 0) && (
        <section className="space-y-4 rounded-2xl border bg-card/50 p-5 backdrop-blur-sm">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-medium uppercase tracking-wider text-muted-foreground">
              <Sparkles className="size-4 text-primary" />
              Today
            </h2>
            <Button asChild variant="ghost" size="sm">
              <Link href="/tasks">
                All tasks
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
          <ul className="space-y-2">
            {[...summary.tasksOverdue, ...summary.tasksToday].slice(0, 6).map((task) => (
              <li key={task.id}>
                <Link
                  href={`/tasks/${task.id}`}
                  className="flex items-center justify-between gap-2 rounded-lg border bg-background/60 px-3 py-2 text-sm transition-colors hover:bg-accent/50"
                >
                  <span className="truncate font-medium">{task.title}</span>
                  {task.overdue ? (
                    <span className="shrink-0 text-xs text-destructive">Overdue</span>
                  ) : (
                    <span className="shrink-0 text-xs text-muted-foreground">Today</span>
                  )}
                </Link>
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
