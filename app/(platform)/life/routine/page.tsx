import { RoutinesList } from "@/components/life/RoutinesList";

export default function LifeRoutinePage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Routines</h1>
      <p className="text-sm text-muted-foreground">Habits separate from one-off tasks. Streaks are informational only.</p>
      <RoutinesList />
    </div>
  );
}