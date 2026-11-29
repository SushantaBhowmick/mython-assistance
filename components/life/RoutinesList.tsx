"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Routine = { id: string; title: string; completedToday: boolean };

export function RoutinesList() {
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [title, setTitle] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/life/routines");
    if (res.ok) {
      const data = await res.json();
      setRoutines(data.routines ?? []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function create() {
    if (!title.trim()) return;
    await fetch("/api/life/routines", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    setTitle("");
    await load();
  }

  async function toggle(routineId: string) {
    const today = new Date().toISOString().slice(0, 10);
    await fetch("/api/life/routines", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ routineId, date: today, completed: true }),
    });
    toast.success("Logged");
    await load();
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="New routine" />
        <Button type="button" onClick={() => void create()}>
          Add
        </Button>
      </div>
      <ul className="space-y-2">
        {routines.map((r) => (
          <li key={r.id} className="flex items-center justify-between rounded-lg border px-3 py-2">
            <span>{r.title}</span>
            <Button
              type="button"
              size="sm"
              variant={r.completedToday ? "secondary" : "default"}
              disabled={r.completedToday}
              onClick={() => void toggle(r.id)}
            >
              {r.completedToday ? "Done today" : "Mark done"}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}