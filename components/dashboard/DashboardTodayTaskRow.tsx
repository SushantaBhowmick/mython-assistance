"use client";

import Link from "next/link";
import { Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Checkbox } from "@/components/ui/checkbox";
import { updateTask } from "@/lib/tasks/api-client";
import type { TaskSummary } from "@/modules/tasks/types";
import { cn } from "@/lib/utils";

export function DashboardTodayTaskRow({
  task,
  onDone,
  onRestore,
}: {
  task: TaskSummary;
  onDone: (id: string) => void;
  onRestore: (task: TaskSummary) => void;
}) {
  const [busy, setBusy] = useState(false);

  async function markDone() {
    if (busy) return;
    setBusy(true);
    onDone(task.id);

    try {
      await updateTask(task.id, { status: "DONE" });
    } catch (err) {
      onRestore(task);
      toast.error(err instanceof Error ? err.message : "Could not complete task");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-lg border bg-background/60 px-3 py-2 text-sm transition-colors hover:bg-accent/40",
        task.overdue && "border-destructive/30",
      )}
    >
      {busy ? (
        <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" aria-hidden />
      ) : (
        <Checkbox
          checked={false}
          disabled={busy}
          onCheckedChange={(v) => {
            if (v === true) void markDone();
          }}
          aria-label={`Mark “${task.title}” done`}
          className="shrink-0"
        />
      )}
      <Link href={`/tasks/${task.id}`} className="min-w-0 flex-1 truncate font-medium hover:text-primary">
        {task.title}
      </Link>
      {task.overdue ? (
        <span className="shrink-0 text-xs text-destructive">Overdue</span>
      ) : (
        <span className="shrink-0 text-xs text-muted-foreground">Today</span>
      )}
    </div>
  );
}