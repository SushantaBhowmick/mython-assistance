"use client";

import { ArrowRight, Loader2, Newspaper } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { NewsItemRow } from "@/components/news/NewsItemRow";
import { NewsModuleLink } from "@/components/news/NewsItemRow";
import { cn } from "@/lib/utils";

type FeedResponse = {
  items: Array<{
    title: string;
    link: string | null;
    pubDate: string | null;
    imageUrl: string | null;
    topic: string;
  }>;
  topicLabels?: Record<string, string>;
};

export function DashboardNewsTeaser({ className }: { className?: string }) {
  const [data, setData] = useState<FeedResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ page: "1", pageSize: "3", topic: "all" });
    void fetch(`/api/news?${params}`, { cache: "no-store" })
      .then((res) => {
        if (!res.ok) throw new Error("Could not load headlines");
        return res.json() as Promise<FeedResponse>;
      })
      .then((json) => {
        if (!cancelled) setData(json);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load news");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const labels = data?.topicLabels ?? {};

  return (
    <section
      className={cn(
        "rounded-2xl border bg-gradient-to-br from-card/80 via-card/50 to-orange-500/5 p-4 backdrop-blur-sm",
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          <Newspaper className="size-4 text-primary" />
          Headlines
        </h2>
        <div className="flex items-center gap-2">
          <NewsModuleLink />
          <Link
            href="/settings/news"
            className="text-[11px] text-muted-foreground hover:text-foreground hover:underline"
          >
            Topics
          </Link>
        </div>
      </div>

      {loading && (
        <div className="flex justify-center py-6 text-muted-foreground">
          <Loader2 className="size-5 animate-spin" />
        </div>
      )}

      {error && !loading && (
        <p className="mt-3 text-sm text-muted-foreground">
          Headlines unavailable.{" "}
          <Link href="/news" className="underline">
            Open News
          </Link>
        </p>
      )}

      {!loading && !error && data?.items.length === 0 && (
        <p className="mt-3 text-sm text-muted-foreground">
          Choose topics in{" "}
          <Link href="/settings/news" className="underline">
            News settings
          </Link>
          .
        </p>
      )}

      {!loading && data && data.items.length > 0 && (
        <ul className="mt-3 space-y-2">
          {data.items.map((item, i) => (
            <li key={`${item.topic}-${item.link ?? item.title}-${i}`}>
              <NewsItemRow
                item={item}
                topicLabel={labels[item.topic] ?? item.topic}
                dense
              />
            </li>
          ))}
        </ul>
      )}

      {!loading && data && data.items.length > 0 && (
        <Link
          href="/news"
          className="mt-3 flex items-center justify-center gap-1 rounded-lg py-2 text-xs font-medium text-primary hover:bg-primary/10"
        >
          View all headlines
          <ArrowRight className="size-3.5" />
        </Link>
      )}
    </section>
  );
}