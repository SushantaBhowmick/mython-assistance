"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { QuickStudyLog } from "@/components/life/QuickStudyLog";

type Summary = {
  topics: { id: string; title: string }[];
  recentAttempts: {
    id: string;
    title: string;
    topic: string | null;
    result: string | null;
    attemptedAt: string;
  }[];
  studyMinutesToday: number;
};

export function StudyLanePanel({ compact }: { compact?: boolean }) {
  const [summary, setSummary] = useState<Summary | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/life/study/summary", { cache: "no-store" });
    if (res.ok) setSummary(await res.json());
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (!summary) return null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium uppercase text-muted-foreground">Study lane</p>
        <span className="text-sm text-muted-foreground">{summary.studyMinutesToday}m logged today</span>
      </div>

      {summary.topics.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {summary.topics.slice(0, compact ? 6 : 20).map((t) => (
            <span key={t.id} className="rounded-full border bg-muted/20 px-2 py-0.5 text-xs">
              {t.title}
            </span>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">
          No topics yet — upload your roadmap under{" "}
          <Link href="/life/plan" className="underline">
            Life plan → Study
          </Link>
          .
        </p>
      )}

      {!compact && <QuickStudyLog onLogged={load} />}

      {summary.recentAttempts.length > 0 && (
        <ul className="space-y-1 text-sm">
          <p className="text-xs text-muted-foreground">Recent problems</p>
          {summary.recentAttempts.slice(0, compact ? 3 : 10).map((a) => (
            <li key={a.id} className="flex justify-between gap-2 text-muted-foreground">
              <span className="truncate text-foreground">{a.title}</span>
              <span className="shrink-0 text-xs">{a.result ?? "—"}</span>
            </li>
          ))}
        </ul>
      )}

      {!compact && (
        <Button variant="secondary" size="sm" asChild>
          <Link href="/life/study">Open study hub</Link>
        </Button>
      )}
    </div>
  );
}