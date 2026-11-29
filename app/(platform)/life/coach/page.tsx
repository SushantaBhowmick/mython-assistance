import { CoachChat } from "@/components/life/CoachChat";

export default function LifeCoachPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Study coach</h1>
      <p className="text-sm text-muted-foreground">
        Replies are formatted as sections and lists (not one blob). <strong>Talk</strong> + mic =
        short spoken answers and follow-up questions. <strong>Correct me</strong> when you explain
        something and want gentle fixes. Groq first, Claude Haiku fallback; TTS uses your browser
        voice (cloud voice is a later upgrade).
      </p>
      <CoachChat />
    </div>
  );
}