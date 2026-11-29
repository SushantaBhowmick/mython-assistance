"use client";

import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const PRESETS = [15, 25, 45, 60];

export function QuickTimeLog({ onLogged }: { onLogged?: () => void }) {
  const [custom, setCustom] = useState("");
  const [saving, setSaving] = useState(false);

  async function log(minutes: number) {
    if (minutes < 1 || minutes > 720) {
      toast.error("Use 1–720 minutes");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/learning/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ minutes }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success(`Logged ${minutes}m study time`);
      setCustom("");
      onLogged?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Log failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-xl border border-dashed bg-muted/10 p-3 space-y-2">
      <p className="text-xs font-medium uppercase text-muted-foreground">Log study time (today)</p>
      <p className="text-xs text-muted-foreground">
        Tracked = study sessions + task time. Routines and milestones are separate. Nothing auto-runs until you log.
      </p>
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((m) => (
          <Button
            key={m}
            type="button"
            size="sm"
            variant="secondary"
            disabled={saving}
            onClick={() => void log(m)}
          >
            +{m}m
          </Button>
        ))}
      </div>
      <div className="flex gap-2">
        <Input
          type="number"
          min={1}
          max={720}
          placeholder="Custom minutes"
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          disabled={saving}
        />
        <Button
          type="button"
          size="sm"
          disabled={saving || !custom}
          onClick={() => void log(Number(custom))}
        >
          Log
        </Button>
      </div>
    </div>
  );
}