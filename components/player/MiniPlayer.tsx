"use client";

import { Maximize2, Pause, Play, SkipBack, SkipForward, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { TrackThumbnail } from "@/components/music/TrackThumbnail";
import { MOBILE_FOOTER_OFFSET } from "@/components/shell/MobileNavMenu";
import { PlayerControls } from "@/components/player/PlayerControls";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { releaseMediaSession } from "@/lib/media-session";
import { usePlayerStore } from "@/store/player-store";

function routeHasMobileFooter(pathname: string) {
  if (pathname.startsWith("/login") || pathname === "/offline") return false;
  if (pathname.startsWith("/settings")) return false;
  return true;
}

export function MiniPlayer() {
  const pathname = usePathname();
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const clearPlayer = usePlayerStore((s) => s.clearPlayer);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const next = usePlayerStore((s) => s.next);
  const previous = usePlayerStore((s) => s.previous);
  const hasMobileFooter = routeHasMobileFooter(pathname);

  if (!currentTrack) return null;
  if (pathname.startsWith("/music/now-playing")) return null;

  return (
    <div
      className={cn(
        "music-mini-player-shell fixed inset-x-0 z-50 border-0 p-2 md:bottom-2",
        hasMobileFooter
          ? "bottom-[calc(var(--mobile-footer)+env(safe-area-inset-bottom))]"
          : "bottom-0 player-safe-bottom",
      )}
      style={{ ["--mobile-footer" as string]: MOBILE_FOOTER_OFFSET }}
    >
      <div className="mx-auto max-w-6xl px-3 py-2 md:px-4">
        <div className="music-mini-bar flex items-center gap-2 rounded-2xl border border-white/10 bg-card/95 px-3 py-2.5 shadow-xl backdrop-blur-md">
          <Link href="/music/now-playing" className="relative size-11 shrink-0 overflow-hidden rounded-lg">
            <TrackThumbnail
              src={currentTrack.thumbnailUrl}
              videoId={currentTrack.videoId}
              alt={currentTrack.title}
            />
          </Link>

          <Link href="/music/now-playing" className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{currentTrack.title}</p>
            <p className="truncate text-xs text-muted-foreground">{currentTrack.channelTitle}</p>
          </Link>

          <div className="flex shrink-0 items-center gap-0.5">
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="rounded-full"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                previous();
              }}
              aria-label="Previous track"
            >
              <SkipBack className="size-4" />
            </Button>
            <Button
              type="button"
              size="icon"
              className="music-accent-btn size-10 rounded-full shadow-md"
              onClick={(e) => {
                e.preventDefault();
                togglePlay();
              }}
              aria-label={isPlaying ? "Pause" : "Play"}
            >
              {isPlaying ? <Pause className="size-4" /> : <Play className="size-4 fill-current" />}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="rounded-full"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                next();
              }}
              aria-label="Next track"
            >
              <SkipForward className="size-4" />
            </Button>
          </div>
          <Button type="button" variant="ghost" size="icon-sm" asChild className="shrink-0">
            <Link href="/music/now-playing" aria-label="Expand player">
              <Maximize2 className="size-4" />
            </Link>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="shrink-0 text-muted-foreground hover:text-foreground"
            onClick={() => {
              clearPlayer();
              releaseMediaSession();
            }}
            aria-label="Close player"
          >
            <X className="size-4" />
          </Button>
        </div>

      </div>
    </div>
  );
}
