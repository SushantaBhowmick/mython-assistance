"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

type Suggestion = {
  title: string;
  estimatedMinutes: number;
  dueAt: string;
  blockKind: string;
};

export function DayTaskSuggestions() {
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/life/day/suggest-tasks", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setSuggestions(data.suggestions ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function confirmAll() {
    setApplying(true);
    try {
      const res = await fetch("/api/life/day/suggest-tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmAll: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success(`Created ${data.created} tasks from today's routine`);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setApplying(false);
    }
  }

  if (loading) return null;
  if (suggestions.length === 0) return null;

  return (
    <div className="rounded-xl border border-dashed bg-muted/10 p-3 space-y-2">
      <p className="text-xs font-medium uppercase text-muted-foreground">Suggested from routine</p>
      <ul className="space-y-1 text-sm">
        {suggestions.slice(0, 5).map((s) => (
          <li key={s.title} className="flex justify-between gap-2 text-muted-foreground">
            <span className="text-foreground">{s.title}</span>
            <span className="shrink-0 text-xs">{s.estimatedMinutes}m</span>
          </li>
        ))}
      </ul>
      <Button type="button" size="sm" disabled={applying} onClick={() => void confirmAll()}>
        Add {suggestions.length} tasks to today (confirm)
      </Button>
    </div>
  );
}