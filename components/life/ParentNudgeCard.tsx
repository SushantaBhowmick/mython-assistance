"use client";

import { Loader2, Sparkles } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

export function ParentNudgeCard() {
  const [text, setText] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function load(period: "morning" | "evening") {
    setLoading(true);
    try {
      const res = await fetch(`/api/life/nudge?period=${period}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setText(data.text);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Nudge failed");
    } finally {
      setLoading(false);
    }
  }

  async function save(period: "morning" | "evening") {
    setLoading(true);
    try {
      const res = await fetch("/api/life/nudge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ period }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setText(data.text);
      toast.success("Saved to AI briefs");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-xl border bg-gradient-to-br from-primary/5 to-transparent p-3 space-y-2">
      <div className="flex items-center gap-2 text-sm font-medium">
        <Sparkles className="size-4 text-primary" />
        Parent coach
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" variant="secondary" disabled={loading} onClick={() => void load("morning")}>
          Morning
        </Button>
        <Button type="button" size="sm" variant="secondary" disabled={loading} onClick={() => void load("evening")}>
          Evening
        </Button>
        <Button type="button" size="sm" variant="outline" disabled={loading} onClick={() => void save("morning")}>
          Save brief
        </Button>
      </div>
      {loading && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
      {text && (
        <p className="whitespace-pre-wrap text-sm text-muted-foreground">{text}</p>
      )}
    </div>
  );
}