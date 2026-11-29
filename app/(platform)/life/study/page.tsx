import Link from "next/link";

import { StudyLanePanel } from "@/components/life/StudyLanePanel";
import { Button } from "@/components/ui/button";

export default function LifeStudyPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Study hub</h1>
        <p className="text-sm text-muted-foreground">
          Topics from your study plan upload, DSA attempt log, and minutes feed the coach even when
          you do not re-upload the roadmap.
        </p>
      </div>
      <StudyLanePanel />
      <Button variant="outline" size="sm" asChild>
        <Link href="/life/coach">Ask coach what to study</Link>
      </Button>
    </div>
  );
}