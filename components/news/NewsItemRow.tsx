"use client";

import type { ReactNode } from "react";
import Link from "next/link";

import { NewsThumbnail } from "@/components/news/NewsThumbnail";
import { cn } from "@/lib/utils";

export type NewsRowItem = {
  title: string;
  link: string | null;
  pubDate: string | null;
  imageUrl: string | null;
  topic: string;
};

export function NewsItemRow({
  item,
  topicLabel,
  dense,
}: {
  item: NewsRowItem;
  topicLabel: string;
  dense?: boolean;
}) {
  const inner = (
    <>
      <NewsThumbnail
        src={item.imageUrl}
        alt=""
        size={dense ? "sm" : "md"}
        className={dense ? "rounded-md" : undefined}
      />
      <span className="min-w-0 flex-1">
        <span className={cn("line-clamp-2 font-medium leading-snug", dense && "text-sm")}>
          {item.title}
        </span>
        <span className="mt-1 block text-[11px] text-muted-foreground">{topicLabel}</span>
      </span>
    </>
  );

  const className = cn(
    "flex gap-3 rounded-xl border bg-background/60 p-2.5 transition-colors",
    item.link && "hover:bg-accent/50",
    dense && "p-2",
  );

  if (item.link) {
    return (
      <a
        href={item.link}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
      >
        {inner}
      </a>
    );
  }

  return <div className={className}>{inner}</div>;
}

export function NewsTeaserShell({
  children,
  footer,
}: {
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <section className="rounded-2xl border bg-card/50 p-4 backdrop-blur-sm">
      {children}
      {footer}
    </section>
  );
}

export function NewsModuleLink({ className }: { className?: string }) {
  return (
    <Link
      href="/news"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-primary/40 bg-primary/15 px-3 py-1 text-xs font-semibold text-primary shadow-sm transition-colors hover:bg-primary/25",
        className,
      )}
    >
      News
    </Link>
  );
}