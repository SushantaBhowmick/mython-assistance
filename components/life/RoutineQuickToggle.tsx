"use client";

import { useState } from "react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";

export function RoutineQuickToggle({
  routines,
  onUpdate,
}: {
  routines: Array<{ id: string; title: string; completedToday: boolean }>;
  onUpdate?: () => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);

  if (routines.length === 0) return null;

  async function toggle(id: string, completed: boolean) {
    setBusy(id);
    try {
      const res = await fetch("/api/life/routines", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          routineId: id,
          date: new Date().toISOString().slice(0, 10),
          completed: !completed,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      onUpdate?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Routine update failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      {routines.map((r) => (
        <button
          key={r.id}
          type="button"
          disabled={busy === r.id}
          onClick={() => void toggle(r.id, r.completedToday)}
          className={cn(
            "rounded-full border px-3 py-1 text-xs transition-colors",
            r.completedToday ? "border-primary bg-primary/10" : "bg-muted/30 hover:bg-muted/50",
          )}
        >
          {r.title} {r.completedToday ? "✓" : "— tap to done"}
        </button>
      ))}
    </div>
  );
}