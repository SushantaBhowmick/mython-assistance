"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Goal = {
  id: string;
  title: string;
  status: string;
  milestones?: Array<{ id: string; title: string; status: string }>;
};

export function GoalsManager() {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [title, setTitle] = useState("");
  const [milestoneTitle, setMilestoneTitle] = useState("");
  const [goalId, setGoalId] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/life/goals", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setGoals(data.goals ?? []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function createGoal() {
    if (!title.trim()) return;
    const res = await fetch("/api/life/goals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, status: "ACTIVE" }),
    });
    if (!res.ok) {
      toast.error("Could not create goal");
      return;
    }
    setTitle("");
    await load();
  }

  async function addMilestone() {
    if (!goalId || !milestoneTitle.trim()) return;
    const res = await fetch("/api/life/milestones", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ goalId, title: milestoneTitle }),
    });
    if (!res.ok) {
      toast.error("Could not add milestone");
      return;
    }
    setMilestoneTitle("");
    await load();
  }

  return (
    <div className="space-y-6">
      <div className="flex gap-2">
        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="New goal" />
        <Button type="button" onClick={() => void createGoal()}>
          Add goal
        </Button>
      </div>

      <ul className="space-y-4">
        {goals.map((g) => (
          <li key={g.id} className="rounded-xl border p-4">
            <p className="font-medium">{g.title}</p>
            <p className="text-xs text-muted-foreground">{g.status}</p>
            <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
              {g.milestones?.map((m) => (
                <li key={m.id}>• {m.title}</li>
              ))}
            </ul>
          </li>
        ))}
      </ul>

      <div className="rounded-xl border border-dashed p-4">
        <p className="text-sm font-medium">Add milestone</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          <select
            className="rounded-md border bg-background px-2 py-2 text-sm"
            value={goalId}
            onChange={(e) => setGoalId(e.target.value)}
          >
            <option value="">Select goal</option>
            {goals.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </select>
          <Input
            value={milestoneTitle}
            onChange={(e) => setMilestoneTitle(e.target.value)}
            placeholder="Milestone"
          />
          <Button type="button" variant="secondary" onClick={() => void addMilestone()}>
            Add
          </Button>
        </div>
      </div>
    </div>
  );
}