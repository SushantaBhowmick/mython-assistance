"use client";

import { useState } from "react";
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

const RESULTS = ["solved", "hint", "failed", "skipped"] as const;

export function QuickStudyLog({ onLogged }: { onLogged?: () => void }) {
  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState("");
  const [platform, setPlatform] = useState("leetcode");
  const [result, setResult] = useState<string>("solved");
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("/api/life/problems", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          topic: topic.trim() || null,
          platform,
          result,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success("Problem logged");
      setTitle("");
      onLogged?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-3 rounded-xl border p-3">
      <p className="text-xs font-medium uppercase text-muted-foreground">Quick DSA log</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor="problem-title">Problem</Label>
          <Input
            id="problem-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Two Sum"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="problem-topic">Topic</Label>
          <Input
            id="problem-topic"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="arrays, graphs…"
          />
        </div>
        <div className="space-y-1">
          <Label>Result</Label>
          <Select value={result} onValueChange={setResult}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {RESULTS.map((r) => (
                <SelectItem key={r} value={r}>
                  {r}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <Button type="submit" size="sm" disabled={saving || !title.trim()}>
        Log attempt
      </Button>
    </form>
  );
}