"use client";

import { Newspaper } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";

export function NewsThumbnail({
  src,
  alt,
  className,
  size = "md",
}: {
  src: string | null | undefined;
  alt: string;
  className?: string;
  size?: "sm" | "md" | "lg";
}) {
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(src) && !failed;

  const box = {
    sm: "size-12 shrink-0",
    md: "size-16 shrink-0",
    lg: "size-20 shrink-0 sm:size-24",
  }[size];

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-lg border bg-muted/40",
        box,
        className,
      )}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src!}
          alt={alt}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="size-full object-cover"
        />
      ) : (
        <span className="flex size-full items-center justify-center bg-gradient-to-br from-primary/20 to-orange-500/10 text-muted-foreground">
          <Newspaper className={size === "sm" ? "size-4" : "size-5"} aria-hidden />
        </span>
      )}
    </div>
  );
}