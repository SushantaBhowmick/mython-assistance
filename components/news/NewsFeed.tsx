"use client";

import { Loader2, Newspaper } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { NewsItemRow, type NewsRowItem } from "@/components/news/NewsItemRow";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type FeedResponse = {
  items: NewsRowItem[];
  page: number;
  pageSize: number;
  hasMore: boolean;
  topics: string[];
  topicLabels?: Record<string, string>;
  activeTopic: string;
};

export function NewsFeed() {
  const [topics, setTopics] = useState<string[]>([]);
  const [topicLabels, setTopicLabels] = useState<Record<string, string>>({});
  const [activeTopic, setActiveTopic] = useState("all");
  const [items, setItems] = useState<NewsRowItem[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const pageRef = useRef(1);
  const loadingMoreRef = useRef(false);

  const fetchPage = useCallback(
    async (nextPage: number, topic: string, replace: boolean) => {
      const params = new URLSearchParams({
        page: String(nextPage),
        pageSize: "10",
        topic,
      });
      const res = await fetch(`/api/news?${params}`, { cache: "no-store" });
      if (!res.ok) {
        throw new Error("Could not load news");
      }
      const data = (await res.json()) as FeedResponse;
      setTopics(data.topics);
      setTopicLabels(data.topicLabels ?? {});
      setHasMore(data.hasMore);
      pageRef.current = data.page;
      setItems((prev) => (replace ? data.items : [...prev, ...data.items]));
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    pageRef.current = 1;
    void fetchPage(1, activeTopic, true)
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load news");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeTopic, fetchPage]);

  useEffect(() => {
    if (!hasMore || loading) return;
    const node = sentinelRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting || loadingMoreRef.current) return;
        loadingMoreRef.current = true;
        setLoadingMore(true);
        const next = pageRef.current + 1;
        void fetchPage(next, activeTopic, false)
          .catch(() => setError("Could not load more"))
          .finally(() => {
            loadingMoreRef.current = false;
            setLoadingMore(false);
          });
      },
      { rootMargin: "200px" },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [activeTopic, fetchPage, hasMore, loading, items.length]);

  const tabs = ["all", ...topics];

  function labelFor(topic: string) {
    return topicLabels[topic] ?? topic;
  }

  return (
    <section className="rounded-2xl border bg-card/40 p-5 backdrop-blur-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-4">
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Newspaper className="size-4 text-primary" />
          Scroll for more — 10 headlines per page
        </p>
        <Button asChild variant="outline" size="sm">
          <Link href="/settings/news">Topics &amp; feeds</Link>
        </Button>
      </div>

      {topics.length > 0 && (
        <div className="sticky top-0 z-10 -mx-1 mt-4 flex gap-2 overflow-x-auto bg-card/80 py-2 backdrop-blur-sm [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {tabs.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => {
                setActiveTopic(tab);
                pageRef.current = 1;
              }}
              className={cn(
                "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors",
                activeTopic === tab
                  ? "border-primary bg-primary text-primary-foreground shadow-sm"
                  : "border-border bg-background/70 text-muted-foreground hover:border-primary/30 hover:text-foreground",
              )}
            >
              {tab === "all" ? "All" : labelFor(tab)}
            </button>
          ))}
        </div>
      )}

      {loading && (
        <div className="flex justify-center py-16 text-muted-foreground">
          <Loader2 className="size-6 animate-spin" />
        </div>
      )}

      {error && !loading && (
        <div className="mt-6 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}{" "}
          <button
            type="button"
            className="underline"
            onClick={() => {
              setError(null);
              setLoading(true);
              void fetchPage(1, activeTopic, true).finally(() => setLoading(false));
            }}
          >
            Retry
          </button>
        </div>
      )}

      {!loading && topics.length === 0 && (
        <p className="mt-8 text-center text-sm text-muted-foreground">
          Pick topics in{" "}
          <Link href="/settings/news" className="font-medium text-primary underline">
            News settings
          </Link>
          .
        </p>
      )}

      {!loading && items.length > 0 && (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {items.map((item, i) => (
            <li key={`${item.topic}-${item.link ?? item.title}-${i}`}>
              <NewsItemRow item={item} topicLabel={labelFor(item.topic)} />
            </li>
          ))}
        </ul>
      )}

      {!loading && loadingMore && (
        <div className="flex justify-center py-6 text-muted-foreground">
          <Loader2 className="size-5 animate-spin" />
        </div>
      )}

      {!loading && items.length === 0 && topics.length > 0 && !error && (
        <p className="py-12 text-center text-sm text-muted-foreground">
          No stories for this tab right now. Try another topic.
        </p>
      )}

      {hasMore && <div ref={sentinelRef} className="h-3 w-full" aria-hidden />}
    </section>
  );
}