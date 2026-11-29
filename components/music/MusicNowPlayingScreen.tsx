"use client";

import {
  ChevronDown,
  Heart,
  ListMusic,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
  Share2,
  Shuffle,
  SkipBack,
  SkipForward,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getRelatedLimit, useNetworkTier } from "@/lib/music/use-network-tier";
import { toast } from "sonner";

import { MusicTrackCard } from "@/components/music/MusicTrackCard";
import { TrackThumbnail } from "@/components/music/TrackThumbnail";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { buildSmartPlaybackQueue } from "@/lib/music/playback-queue";
import {
  addFavorite,
  getFavorites,
  getRecommendations,
  removeFavorite,
} from "@/lib/music/api-client";
import { formatPlayerTime } from "@/lib/player/youtube-types";
import { usePlayerStore } from "@/store/player-store";
import type { MusicTrack, RecommendationItem } from "@/types/music";
import { cn } from "@/lib/utils";

type QueueFilter = "all" | "familiar" | "discover";

export function MusicNowPlayingScreen() {
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const queue = usePlayerStore((s) => s.queue);
  const currentIndex = usePlayerStore((s) => s.currentIndex);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const duration = usePlayerStore((s) => s.duration);
  const currentTime = usePlayerStore((s) => s.currentTime);
  const musicViewMode = usePlayerStore((s) => s.musicViewMode);
  const autoplayRelated = usePlayerStore((s) => s.autoplayRelated);
  const switchMusicViewMode = usePlayerStore((s) => s.switchMusicViewMode);
  const shuffleEnabled = usePlayerStore((s) => s.shuffleEnabled);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);
  const setAutoplayRelated = usePlayerStore((s) => s.setAutoplayRelated);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const previous = usePlayerStore((s) => s.previous);
  const next = usePlayerStore((s) => s.next);
  const seekTo = usePlayerStore((s) => s.seekTo);
  const selectTrack = usePlayerStore((s) => s.selectTrack);
  const skipBy = usePlayerStore((s) => s.skipBy);
  const setQueue = usePlayerStore((s) => s.setQueue);

  const [tab, setTab] = useState<"upnext" | "related">("upnext");
  const [scrubTime, setScrubTime] = useState<number | null>(null);
  const queueHydratedFor = useRef<string | null>(null);
  const [queueFilter, setQueueFilter] = useState<QueueFilter>("all");
  const [related, setRelated] = useState<RecommendationItem[]>([]);
  const [favorite, setFavorite] = useState(false);
  const [showQueue, setShowQueue] = useState(true);
  const networkTier = useNetworkTier();

  const loadRelated = useCallback(async () => {
    if (!currentTrack) return;
    const res = await getRecommendations({
      limit: getRelatedLimit(networkTier),
      exclude: currentTrack.videoId,
      seedChannel: currentTrack.channelTitle,
      seedTitle: currentTrack.title,
    });
    setRelated(res.items);
  }, [currentTrack, networkTier]);

  useEffect(() => {
    void loadRelated();
  }, [loadRelated]);

  useEffect(() => {
    if (!currentTrack || related.length === 0) return;
    if (queueHydratedFor.current === currentTrack.videoId) return;

    const existing = usePlayerStore.getState().queue;
    if (existing.length > 1) {
      queueHydratedFor.current = currentTrack.videoId;
      return;
    }

    const merged = buildSmartPlaybackQueue(
      currentTrack,
      [
        currentTrack,
        ...related.map((item) => item.track),
        ...existing.filter((t) => t.videoId !== currentTrack.videoId),
      ],
      { diversify: true },
    );
    setQueue(merged);
    queueHydratedFor.current = currentTrack.videoId;
  }, [currentTrack, related, setQueue]);

  useEffect(() => {
    queueHydratedFor.current = null;
  }, [currentTrack?.videoId]);

  useEffect(() => {
    void getFavorites()
      .then(({ favorites }) => {
        setFavorite(favorites.some((f) => f.track.videoId === currentTrack?.videoId));
      })
      .catch(() => undefined);
  }, [currentTrack?.videoId]);

  const familiarIds = useMemo(() => new Set(queue.map((t) => t.videoId)), [queue]);

  const filteredQueue = useMemo(() => {
    if (queueFilter === "all") return queue;
    if (queueFilter === "familiar") return queue.filter((t) => familiarIds.has(t.videoId));
    return related.map((r) => r.track).filter((t) => !familiarIds.has(t.videoId));
  }, [queue, queueFilter, related, familiarIds]);

  async function toggleFavorite() {
    if (!currentTrack) return;
    try {
      if (favorite) {
        toast.info("Open Favorites to remove saved tracks.");
      } else {
        const id = await ensureSavedTrack(currentTrack);
        await addFavorite(id);
        setFavorite(true);
        toast.success("Saved to favorites");
      }
    } catch {
      toast.error("Could not update favorite");
    }
  }

  if (!currentTrack) {
    return (
      <div className="mx-auto max-w-lg space-y-4 py-16 text-center">
        <p className="text-muted-foreground">Nothing playing.</p>
        <Button asChild className="music-accent-btn">
          <Link href="/music">Browse music</Link>
        </Button>
      </div>
    );
  }

  const progressMax = duration > 0 ? duration : Math.max(currentTime, 1);
  const sliderTime = scrubTime ?? currentTime;

  return (
    <div className="music-now-playing mx-auto flex max-w-lg flex-col gap-5 pb-10">
      <div className="flex items-center justify-between gap-2">
        <Button variant="ghost" size="icon" className="rounded-full" asChild>
          <Link href="/music" aria-label="Back to music">
            <ChevronDown className="size-5 rotate-90" />
          </Link>
        </Button>
        <div className="flex rounded-full border border-white/10 bg-black/40 p-1 text-xs font-semibold shadow-inner">
          <button
            type="button"
            className={cn(
              "min-w-[4.5rem] rounded-full px-4 py-2 transition-all duration-200",
              musicViewMode === "song"
                ? "music-accent-btn shadow-md"
                : "text-muted-foreground hover:text-foreground",
            )}
            onClick={() => switchMusicViewMode("song")}
          >
            Song
          </button>
          <button
            type="button"
            className={cn(
              "min-w-[4.5rem] rounded-full px-4 py-2 transition-all duration-200",
              musicViewMode === "video"
                ? "music-accent-btn shadow-md"
                : "text-muted-foreground hover:text-foreground",
            )}
            onClick={() => switchMusicViewMode("video")}
          >
            Video
          </button>
        </div>
        <span className="w-10" aria-hidden />
      </div>

      <div
        className={cn(
          "relative w-full overflow-hidden rounded-3xl border border-white/10 bg-black/80 shadow-2xl ring-1 ring-white/5 transition-[aspect-ratio] duration-300 ease-out",
          musicViewMode === "video" ? "aspect-video" : "aspect-square bg-card/90",
        )}
      >
        <div
          id="music-video-slot"
          className={cn(
            "absolute inset-0 bg-black transition-opacity duration-300",
            musicViewMode === "video" ? "opacity-100" : "pointer-events-none opacity-0",
          )}
          aria-hidden={musicViewMode !== "video"}
          aria-label="Video player"
        />
        <div
          className={cn(
            "absolute inset-0 transition-opacity duration-300",
            musicViewMode === "song" ? "opacity-100" : "pointer-events-none opacity-0",
          )}
          aria-hidden={musicViewMode !== "song"}
        >
          <TrackThumbnail
            src={currentTrack.thumbnailUrl}
            videoId={currentTrack.videoId}
            size="hero"
            alt={currentTrack.title}
            className="h-full w-full object-contain"
          />
        </div>
      </div>

      <div className="space-y-1 px-1">
        <p className="text-xl font-semibold leading-tight">{currentTrack.title}</p>
        <p className="text-sm text-muted-foreground">{currentTrack.channelTitle}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="gap-1.5 rounded-full"
          onClick={() => void toggleFavorite()}
        >
          <Heart className={cn("size-4", favorite && "fill-red-500 text-red-500")} />
          Save
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="gap-1.5 rounded-full"
          onClick={() => {
            void navigator.clipboard?.writeText(
              `https://www.youtube.com/watch?v=${currentTrack.videoId}`,
            );
            toast.success("Link copied");
          }}
        >
          <Share2 className="size-4" />
          Share
        </Button>
        <Button type="button" variant="secondary" size="sm" className="gap-1.5 rounded-full" asChild>
          <Link href="/music/playlists">
            <ListMusic className="size-4" />
            Playlist
          </Link>
        </Button>
      </div>

      <div className="relative z-40 space-y-2 px-1">
        <div className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
          <span className="w-10 text-right">{formatPlayerTime(sliderTime)}</span>
          <Slider
            value={[Math.min(sliderTime, progressMax)]}
            min={0}
            max={progressMax}
            step={0.25}
            aria-label="Seek"
            onValueChange={(v) => setScrubTime(v[0] ?? 0)}
            onValueCommit={(v) => {
              seekTo(v[0] ?? 0);
              setScrubTime(null);
            }}
            className="music-seek-slider flex-1 py-3"
          />
          <span className="w-10">{formatPlayerTime(duration)}</span>
        </div>
        <div className="flex items-center justify-center gap-3 sm:gap-5">
          <Button
            type="button"
            variant={shuffleEnabled ? "secondary" : "ghost"}
            size="icon"
            className="rounded-full"
            onClick={toggleShuffle}
            aria-pressed={shuffleEnabled}
          >
            <Shuffle className="size-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="rounded-full"
            onClick={() => skipBy(-10)}
            aria-label="Back 10 seconds"
          >
            <RotateCcw className="size-4" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className="rounded-full" onClick={previous}>
            <SkipBack className="size-5" />
          </Button>
          <Button
            type="button"
            size="icon"
            className="music-accent-btn size-[3.75rem] rounded-full shadow-lg ring-4 ring-black/20"
            onClick={togglePlay}
          >
            {isPlaying ? <Pause className="size-7" /> : <Play className="size-7 fill-current pl-0.5" />}
          </Button>
          <Button type="button" variant="ghost" size="icon" className="rounded-full" onClick={next}>
            <SkipForward className="size-5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="rounded-full"
            onClick={() => skipBy(10)}
            aria-label="Forward 10 seconds"
          >
            <RotateCw className="size-4" />
          </Button>
          <Button
            type="button"
            variant={autoplayRelated ? "secondary" : "ghost"}
            size="icon"
            className="rounded-full"
            onClick={() => setAutoplayRelated(!autoplayRelated)}
            title="Repeat queue"
          >
            <Repeat className="size-4" />
          </Button>
        </div>
      </div>

      <div className="rounded-2xl border bg-card/60 p-3">
        <p className="text-xs font-medium uppercase text-muted-foreground">Playing from</p>
        <p className="text-sm font-medium">{currentTrack.channelTitle}</p>
      </div>

      <div className="flex gap-2 border-b pb-2 text-sm">
        {(["upnext", "related"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={cn(
              "rounded-full px-4 py-1.5 capitalize",
              tab === t ? "music-accent-btn" : "text-muted-foreground",
            )}
          >
            {t === "upnext" ? "Up next" : "Related"}
          </button>
        ))}
        <button
          type="button"
          className="ml-auto text-xs text-muted-foreground"
          onClick={() => setShowQueue((s) => !s)}
        >
          {showQueue ? "Hide" : "Show"}
        </button>
      </div>

      <div className="flex items-center justify-between rounded-xl border bg-muted/20 px-3 py-2">
        <div>
          <p className="text-sm font-medium">Autoplay related</p>
          <p className="text-xs text-muted-foreground">Endless listening from your queue</p>
        </div>
        <Switch checked={autoplayRelated} onCheckedChange={setAutoplayRelated} />
      </div>

      {showQueue && tab === "upnext" && (
        <>
          <div className="flex gap-2 overflow-x-auto pb-1 text-xs">
            {(
              [
                ["all", "All"],
                ["familiar", "Familiar"],
                ["discover", "Discover"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setQueueFilter(id)}
                className={cn(
                  "shrink-0 rounded-full border px-3 py-1",
                  queueFilter === id ? "music-accent-btn border-transparent" : "bg-background",
                )}
              >
                {label}
              </button>
            ))}
          </div>
          <ul className="space-y-2">
            {filteredQueue.slice(0, 15).map((track, i) => (
              <li key={`${track.videoId}-${i}`}>
                <MusicTrackCard
                  track={track}
                  queue={buildSmartPlaybackQueue(
                    track,
                    queue.length > 0 ? queue : related.map((r) => r.track),
                    { diversify: true },
                  )}
                  showActions={false}
                  className={i === currentIndex ? "border-primary/40" : undefined}
                />
              </li>
            ))}
          </ul>
        </>
      )}

      {showQueue && tab === "related" && (
        <ul className="space-y-2">
          {related.map((item) => (
            <li key={item.track.videoId}>
              <MusicTrackCard
                track={item.track}
                queue={buildSmartPlaybackQueue(item.track, [
                  item.track,
                  ...related.map((r) => r.track),
                ])}
                showActions={false}
              />
              <p className="px-3 pb-1 text-[11px] text-muted-foreground">{item.reason}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

async function ensureSavedTrack(track: MusicTrack): Promise<string> {
  const { saveTrack } = await import("@/lib/music/api-client");
  const { track: saved } = await saveTrack(track);
  return saved.id;
}