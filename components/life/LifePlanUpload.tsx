"use client";

import { Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";

type IngestPhase = "idle" | "upload" | "extract" | "ai" | "apply";
type PlanKind = "ROUTINE" | "STUDY" | "COMBINED";

const PHASE_LABEL: Record<Exclude<IngestPhase, "idle">, string> = {
  upload: "Uploading file…",
  extract: "Extracting text from document…",
  ai: "AI is structuring your plan (Groq → Haiku if needed)…",
  apply: "Applying to your workspace…",
};

const PHASE_PROGRESS: Record<Exclude<IngestPhase, "idle">, number> = {
  upload: 25,
  extract: 45,
  ai: 80,
  apply: 95,
};

export function LifePlanUpload({
  kind = "COMBINED",
  defaultTitle = "Life plan",
  onSuccess,
}: {
  kind?: PlanKind;
  defaultTitle?: string;
  onSuccess?: () => void;
}) {
  const [title, setTitle] = useState(defaultTitle);
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<Record<string, unknown> | null>(null);
  const [planId, setPlanId] = useState<string | null>(null);
  const [planKind, setPlanKind] = useState<PlanKind>(kind);
  const [phase, setPhase] = useState<IngestPhase>("idle");
  const [fileName, setFileName] = useState<string | null>(null);

  const busy = phase !== "idle";

  async function ingest(file?: File) {
    setPreview(null);
    try {
      if (file) {
        setFileName(file.name);
        setPhase("upload");
        await new Promise((r) => setTimeout(r, 120));
        setPhase("extract");
      } else {
        setFileName(null);
      }

      setPhase("ai");
      let res: Response;
      if (file) {
        const form = new FormData();
        form.set("title", title);
        form.set("kind", kind);
        form.set("file", file);
        res = await fetch("/api/life/plan/ingest", { method: "POST", body: form });
      } else {
        res = await fetch("/api/life/plan/ingest", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title, text, kind }),
        });
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setPreview(data.preview);
      setPlanId(data.planId);
      setPlanKind(data.kind ?? kind);
      toast.success("Plan parsed — review and apply");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Ingest failed");
    } finally {
      setPhase("idle");
    }
  }

  async function apply() {
    if (!preview) return;
    setPhase("apply");
    try {
      const res = await fetch("/api/life/plan/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preview, planId, kind: planKind }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success("Applied — dashboard will use your schedule for today");
      onSuccess?.();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Apply failed");
    } finally {
      setPhase("idle");
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <Label>Document title</Label>
        <Input value={title} onChange={(e) => setTitle(e.target.value)} disabled={busy} />
      </div>
      <div>
        <Label>Paste plan text</Label>
        <Textarea
          className="min-h-[140px]"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Or upload PDF / .docx"
          disabled={busy}
        />
      </div>

      {phase !== "idle" && (
        <div className="space-y-2 rounded-xl border bg-muted/20 p-4" role="status" aria-live="polite">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Loader2 className="size-4 animate-spin" />
            {PHASE_LABEL[phase]}
            {fileName ? (
              <span className="truncate font-normal text-muted-foreground">({fileName})</span>
            ) : null}
          </div>
          <Progress value={PHASE_PROGRESS[phase]} className="h-2" />
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Button type="button" disabled={busy || !text.trim()} onClick={() => void ingest()}>
          Parse text with AI
        </Button>
        <Label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm">
          {busy ? <Loader2 className="size-4 animate-spin" /> : "Upload PDF / .docx"}
          <input
            type="file"
            accept=".pdf,.docx,.txt,.md,application/pdf"
            className="hidden"
            disabled={busy}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void ingest(f);
              e.target.value = "";
            }}
          />
        </Label>
      </div>

      {preview && (
        <div className="space-y-2">
          <pre className="max-h-64 overflow-auto rounded-lg border bg-muted/30 p-3 text-xs">
            {JSON.stringify(preview, null, 2)}
          </pre>
          <Button type="button" onClick={() => void apply()} disabled={busy}>
            Apply ({planKind === "ROUTINE" ? "routine only" : planKind === "STUDY" ? "study only" : "full"})
          </Button>
        </div>
      )}
    </div>
  );
}