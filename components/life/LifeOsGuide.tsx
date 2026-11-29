"use client";

import { BookOpen } from "lucide-react";
import { useEffect, useState } from "react";

import { NoteMarkdownPreview } from "@/components/notes/NoteMarkdownPreview";

export function LifeOsGuide() {
  const [markdown, setMarkdown] = useState<string>("");
  const [open, setOpen] = useState(true);

  useEffect(() => {
    void (async () => {
      const res = await fetch("/api/life/guide", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setMarkdown(data.markdown ?? "");
      }
    })();
  }, []);

  if (!markdown) {
    return (
      <p className="text-sm text-muted-foreground">Loading Life OS guide…</p>
    );
  }

  return (
    <section className="rounded-2xl border bg-card/60 p-6">
      <button
        type="button"
        className="flex w-full items-center gap-2 text-left"
        onClick={() => setOpen((v) => !v)}
      >
        <BookOpen className="size-4 text-primary" />
        <h2 className="font-medium">How Life OS works</h2>
        <span className="ml-auto text-xs text-muted-foreground">{open ? "Hide" : "Show"}</span>
      </button>
      {open && (
        <div className="mt-4 max-h-[min(70vh,520px)] overflow-y-auto rounded-xl border bg-muted/10 p-4">
          <NoteMarkdownPreview content={markdown} />
        </div>
      )}
    </section>
  );
}