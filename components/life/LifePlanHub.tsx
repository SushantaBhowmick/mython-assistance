"use client";

import { Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { LifePlanUpload } from "@/components/life/LifePlanUpload";
import { Button } from "@/components/ui/button";

type PlanKind = "ROUTINE" | "STUDY" | "COMBINED";

type StoredDoc = {
  id: string;
  kind: PlanKind;
  title: string;
  status: string;
  versions: Array<{
    version: number;
    createdAt: string;
    excerpt: string;
    charCount: number;
  }>;
};

export function LifePlanHub() {
  const [tab, setTab] = useState<PlanKind>("ROUTINE");
  const [library, setLibrary] = useState<StoredDoc[]>([]);

  const loadLibrary = useCallback(async () => {
    const res = await fetch("/api/life/plan/documents", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setLibrary(data.documents ?? []);
    }
  }, []);

  useEffect(() => {
    void loadLibrary();
  }, [loadLibrary]);

  const titles: Record<PlanKind, string> = {
    ROUTINE: "Daily routine",
    STUDY: "Study roadmap",
    COMBINED: "Full plan (routine + study)",
  };

  const descriptions: Record<PlanKind, string> = {
    ROUTINE:
      "One routine slot per workspace — a new upload **replaces** the file (versions kept). Delete below to start fresh.",
    STUDY:
      "Each upload adds a **separate** study document you can apply or delete. Apply still merges goals by title.",
    COMBINED: "One file with everything (like your merged PDF). Prefer separate tabs when possible.",
  };

  async function deleteDoc(doc: StoredDoc, wipeApplied: boolean) {
    const label =
      wipeApplied && doc.kind === "ROUTINE"
        ? "Delete routine file and clear applied schedule/routines?"
        : wipeApplied && doc.kind === "STUDY"
          ? "Delete study file and wipe goals/milestones/courses from this workspace?"
          : "Delete this upload and all its versions?";
    if (!window.confirm(label)) return;

    try {
      const res = await fetch(`/api/life/plan/documents/${doc.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wipeApplied }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success(wipeApplied ? "Deleted and workspace data cleared" : "Document deleted");
      await loadLibrary();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap gap-2">
        {(["ROUTINE", "STUDY", "COMBINED"] as PlanKind[]).map((k) => (
          <Button
            key={k}
            type="button"
            variant={tab === k ? "default" : "outline"}
            size="sm"
            onClick={() => setTab(k)}
          >
            {k === "ROUTINE" ? "Routine" : k === "STUDY" ? "Study" : "Both"}
          </Button>
        ))}
      </div>

      <p className="text-sm text-muted-foreground">{descriptions[tab]}</p>

      <LifePlanUpload
        key={tab}
        kind={tab}
        defaultTitle={titles[tab]}
        onSuccess={() => void loadLibrary()}
      />

      <section className="space-y-3 rounded-xl border p-4">
        <h2 className="font-medium">Your uploaded sources</h2>
        <p className="text-xs text-muted-foreground">
          Routine: one doc (replace on upload). Study: many docs. Delete removes PDF/text versions; optional wipe clears
          applied data.
        </p>
        {library.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nothing stored yet. Upload above.</p>
        ) : (
          <ul className="space-y-3">
            {library.map((doc) => (
              <li key={doc.id} className="rounded-lg border bg-muted/20 p-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{doc.title}</span>
                  <span className="rounded-full border px-2 py-0.5 text-xs">{doc.kind}</span>
                  <span className="text-xs text-muted-foreground">{doc.status}</span>
                </div>
                {doc.versions[0] && (
                  <p className="mt-2 line-clamp-3 text-xs text-muted-foreground">
                    v{doc.versions[0].version} — {doc.versions[0].excerpt}
                  </p>
                )}
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void deleteDoc(doc, false)}
                  >
                    <Trash2 className="mr-1 size-3" />
                    Delete file
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    onClick={() => void deleteDoc(doc, true)}
                  >
                    Delete + start fresh
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}