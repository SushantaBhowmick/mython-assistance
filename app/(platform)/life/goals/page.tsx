import { GoalsManager } from "@/components/life/GoalsManager";

export default function LifeGoalsPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Goals & milestones</h1>
      <p className="text-sm text-muted-foreground">
        Track progress toward your roadmap. Link tasks to milestones from the task editor.
      </p>
      <GoalsManager />
    </div>
  );
}