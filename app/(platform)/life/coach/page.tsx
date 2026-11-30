import { CoachChat } from "@/components/life/CoachChat";

export default function LifeCoachPage() {
  return (
    <div className="w-full space-y-3">
      <h1 className="text-2xl font-semibold tracking-tight">Study coach</h1>
      <p className="text-sm text-muted-foreground">
        Uses your <strong>timezone</strong>, weekday, and Life OS schedule on every reply.{" "}
        <strong>Talk</strong> + mic for voice; <strong>Correct me</strong> for interview-style
        feedback.
      </p>
      <CoachChat />
    </div>
  );
}