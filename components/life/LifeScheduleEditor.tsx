"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

type Block = {
  label: string;
  start: string;
  end: string;
  kind: string;
};

export function LifeScheduleEditor() {
  const [mode, setMode] = useState<"TARGET" | "ACTUAL">("TARGET");
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [blocksJson, setBlocksJson] = useState("[]");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void (async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/life/schedule?mode=${mode}`, { cache: "no-store" });
        const data = await res.json();
        if (data.profile) {
          setTimezone(data.profile.timezone);
          setBlocksJson(JSON.stringify(data.profile.blocks ?? [], null, 2));
        } else {
          setBlocksJson("[]");
        }
      } catch {
        toast.error("Failed to load schedule");
      } finally {
        setLoading(false);
      }
    })();
  }, [mode]);

  async function save() {
    setSaving(true);
    try {
      let blocks: Block[] = [];
      blocks = JSON.parse(blocksJson) as Block[];
      const res = await fetch("/api/life/schedule", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, timezone, blocks }),
      });
      if (!res.ok) throw new Error((await res.json()).error);
      toast.success("Schedule saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Invalid JSON");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label>Profile mode</Label>
          <Select value={mode} onValueChange={(v) => setMode(v as "TARGET" | "ACTUAL")}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="TARGET">Target routine</SelectItem>
              <SelectItem value="ACTUAL">Actual routine</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label>Timezone (IANA)</Label>
          <Input value={timezone} onChange={(e) => setTimezone(e.target.value)} />
        </div>
      </div>

      <div>
        <Label>Schedule blocks (JSON)</Label>
        <p className="mb-2 text-xs text-muted-foreground">
          Each block: label, start/end HH:MM, kind (work, learning, gym, meal, sleep, …), optional days
          [0-6].
        </p>
        <Textarea
          className="min-h-[240px] font-mono text-xs"
          value={blocksJson}
          onChange={(e) => setBlocksJson(e.target.value)}
          disabled={loading}
        />
      </div>

      <Button type="button" onClick={() => void save()} disabled={saving || loading}>
        {saving ? "Saving…" : "Save schedule"}
      </Button>
    </div>
  );
}