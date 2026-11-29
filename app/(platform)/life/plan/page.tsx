import { LifePlanHub } from "@/components/life/LifePlanHub";

export default function LifePlanPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Life plan engine</h1>
      <p className="text-sm text-muted-foreground">
        Upload <strong>routine</strong> and <strong>study</strong> separately. Replace files anytime — progress
        merges, it does not reset. Dashboard shows today&apos;s blocks from your routine.
      </p>
      <LifePlanHub />
    </div>
  );
}