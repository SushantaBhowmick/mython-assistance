"use client";

import { Check, Newspaper, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { slugCustomTopicId, type NewsCustomTopic } from "@/lib/news/custom";
import { cn } from "@/lib/utils";

type CatalogTopic = {
  id: string;
  label: string;
  description: string;
};

export default function NewsSettingsPage() {
  const [catalog, setCatalog] = useState<CatalogTopic[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [customTopics, setCustomTopics] = useState<NewsCustomTopic[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [draftLabel, setDraftLabel] = useState("");
  const [draftFeed, setDraftFeed] = useState("");

  useEffect(() => {
    void (async () => {
      const res = await fetch("/api/news/preferences");
      if (!res.ok) {
        setLoading(false);
        return;
      }
      const data = await res.json();
      setCatalog(data.catalog ?? []);
      setSelected(data.newsTopics ?? []);
      setCustomTopics(data.customTopics ?? []);
      setLoading(false);
    })();
  }, []);

  function toggle(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]));
  }

  function addCustom() {
    const label = draftLabel.trim();
    const feedUrl = draftFeed.trim();
    if (!label || !feedUrl) {
      toast.error("Enter a name and RSS feed URL");
      return;
    }
    try {
      new URL(feedUrl);
    } catch {
      toast.error("Feed URL must be a valid https URL");
      return;
    }

    let id = slugCustomTopicId(label);
    let suffix = 1;
    while (
      customTopics.some((t) => t.id === id) ||
      catalog.some((t) => t.id === id)
    ) {
      id = `${slugCustomTopicId(label)}-${suffix}`;
      suffix += 1;
    }

    const row: NewsCustomTopic = { id, label, feedUrl };
    setCustomTopics((prev) => [...prev, row]);
    setSelected((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setDraftLabel("");
    setDraftFeed("");
    toast.success("Custom feed added — save to apply");
  }

  function updateCustom(id: string, patch: Partial<Pick<NewsCustomTopic, "label" | "feedUrl">>) {
    setCustomTopics((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    );
  }

  function removeCustom(id: string) {
    setCustomTopics((prev) => prev.filter((t) => t.id !== id));
    setSelected((prev) => prev.filter((t) => t !== id));
  }

  async function save() {
    if (selected.length === 0) {
      toast.error("Select at least one topic");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/news/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ newsTopics: selected, customTopics }),
      });
      if (!res.ok) {
        const data = await res.json();
        toast.error(data.error ?? "Save failed");
        return;
      }
      const data = await res.json();
      setCustomTopics(data.customTopics ?? customTopics);
      setSelected(data.newsTopics ?? selected);
      toast.success("News topics saved");
    } catch {
      toast.error("Save failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border bg-card/60 p-6">
        <div className="flex items-start gap-3">
          <span className="flex size-10 items-center justify-center rounded-xl border bg-background/80">
            <Newspaper className="size-5 text-primary" />
          </span>
          <div>
            <h1 className="text-2xl font-semibold">News settings</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Feeds power the{" "}
              <Link href="/news" className="font-medium text-primary underline">
                News hub
              </Link>{" "}
              and the dashboard teaser (3 headlines).
            </p>
          </div>
        </div>
      </div>

      <section className="space-y-3 rounded-2xl border p-6">
        <h2 className="font-medium">Popular topics</h2>
        <p className="text-sm text-muted-foreground">
          Includes <strong className="font-medium text-foreground">IT &amp; Dev</strong> and other
          curated RSS feeds. Tabs on the News page match what you enable here.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {catalog.map((topic) => {
            const on = selected.includes(topic.id);
            return (
              <button
                key={topic.id}
                type="button"
                disabled={loading}
                onClick={() => toggle(topic.id)}
                className={cn(
                  "flex items-start gap-3 rounded-xl border p-4 text-left transition-colors",
                  on
                    ? "border-primary/40 bg-primary/10"
                    : "border-border bg-background/40 hover:bg-accent/40",
                )}
              >
                <span
                  className={cn(
                    "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border",
                    on && "border-primary bg-primary text-primary-foreground",
                  )}
                >
                  {on ? <Check className="size-3" /> : null}
                </span>
                <span>
                  <span className="font-medium">{topic.label}</span>
                  <p className="mt-0.5 text-xs text-muted-foreground">{topic.description}</p>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border p-6">
        <div>
          <h2 className="font-medium">Your RSS feeds</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Add any public RSS/Atom URL. They appear as their own tab in News.
          </p>
        </div>

        {customTopics.length > 0 && (
          <ul className="space-y-3">
            {customTopics.map((topic) => {
              const on = selected.includes(topic.id);
              return (
                <li
                  key={topic.id}
                  className="space-y-2 rounded-xl border bg-background/40 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => toggle(topic.id)}
                      className={cn(
                        "rounded-full border px-2.5 py-0.5 text-[11px] font-medium",
                        on
                          ? "border-primary bg-primary/15 text-primary"
                          : "text-muted-foreground",
                      )}
                    >
                      {on ? "Enabled" : "Disabled"}
                    </button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8 text-muted-foreground"
                      onClick={() => removeCustom(topic.id)}
                      aria-label="Remove feed"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label htmlFor={`${topic.id}-label`}>Name</Label>
                      <Input
                        id={`${topic.id}-label`}
                        value={topic.label}
                        onChange={(e) => updateCustom(topic.id, { label: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1 sm:col-span-2">
                      <Label htmlFor={`${topic.id}-feed`}>Feed URL</Label>
                      <Input
                        id={`${topic.id}-feed`}
                        type="url"
                        value={topic.feedUrl}
                        onChange={(e) => updateCustom(topic.id, { feedUrl: e.target.value })}
                      />
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <div className="rounded-xl border border-dashed bg-muted/20 p-4">
          <p className="text-sm font-medium">Add feed</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="new-label">Name</Label>
              <Input
                id="new-label"
                placeholder="e.g. Company blog"
                value={draftLabel}
                onChange={(e) => setDraftLabel(e.target.value)}
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label htmlFor="new-feed">RSS URL</Label>
              <Input
                id="new-feed"
                type="url"
                placeholder="https://example.com/feed.xml"
                value={draftFeed}
                onChange={(e) => setDraftFeed(e.target.value)}
              />
            </div>
          </div>
          <Button type="button" variant="secondary" size="sm" className="mt-3" onClick={addCustom}>
            <Plus className="size-4" />
            Add custom feed
          </Button>
        </div>
      </section>

      <Button type="button" onClick={() => void save()} disabled={loading || saving}>
        {saving ? "Saving…" : "Save topics"}
      </Button>
    </div>
  );
}