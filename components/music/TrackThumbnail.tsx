"use client";

import { useEffect, useMemo, useState } from "react";

import {
  parseVideoIdFromThumbnailUrl,
  resolveArtworkCandidates,
  type ArtworkSize,
} from "@/lib/music/thumbnails";
import { useNetworkTier } from "@/lib/music/use-network-tier";
import { cn } from "@/lib/utils";

interface TrackThumbnailProps {
  src: string;
  alt: string;
  className?: string;
  /** When set, picks sharper YouTube artwork with fallbacks. */
  videoId?: string;
  size?: ArtworkSize;
}

export function TrackThumbnail({
  src,
  alt,
  className,
  videoId,
  size = "list",
}: TrackThumbnailProps) {
  const tier = useNetworkTier();
  const resolvedVideoId = videoId ?? parseVideoIdFromThumbnailUrl(src);

  const candidates = useMemo(() => {
    if (!resolvedVideoId) return [src];
    return resolveArtworkCandidates({ videoId: resolvedVideoId, thumbnailUrl: src }, size, tier);
  }, [resolvedVideoId, size, src, tier]);

  const [index, setIndex] = useState(0);

  useEffect(() => {
    setIndex(0);
  }, [candidates.join("|")]);

  const activeSrc = candidates[Math.min(index, candidates.length - 1)] ?? src;

  return (
    <img
      src={activeSrc}
      alt={alt}
      loading={size === "hero" ? "eager" : "lazy"}
      decoding="async"
      fetchPriority={size === "hero" ? "high" : "auto"}
      onError={() => {
        setIndex((i) => (i < candidates.length - 1 ? i + 1 : i));
      }}
      className={cn("size-full object-cover", className)}
    />
  );
}