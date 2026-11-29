"use client";

import Link from "next/link";

import { TrackThumbnail } from "@/components/music/TrackThumbnail";
import { PlayerControls } from "@/components/player/PlayerControls";
import { Button } from "@/components/ui/button";
import { usePlayerStore } from "@/store/player-store";

export default function NowPlayingPage() {
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const queue = usePlayerStore((s) => s.queue);
  const currentIndex = usePlayerStore((s) => s.currentIndex);
  const selectTrack = usePlayerStore((s) => s.selectTrack);

  if (!currentTrack) {
    return (
      <div className="mx-auto max-w-lg space-y-4 py-12 text-center">
        <p className="text-muted-foreground">Nothing playing.</p>
        <Button asChild>
          <Link href="/music">Browse music</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-6 pb-28">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Now playing</h1>
        <Button asChild variant="ghost" size="sm">
          <Link href="/music">Back to music</Link>
        </Button>
      </div>

      <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
        <div className="aspect-square w-full bg-muted">
          <TrackThumbnail src={currentTrack.thumbnailUrl} alt={currentTrack.title} />
        </div>
        <div className="space-y-1 p-5">
          <p className="text-lg font-semibold leading-snug">{currentTrack.title}</p>
          <p className="text-sm text-muted-foreground">{currentTrack.channelTitle}</p>
        </div>
      </div>

      <PlayerControls variant="full" />

      {queue.length > 1 && (
        <section className="space-y-2">
          <h2 className="text-sm font-medium uppercase text-muted-foreground">Up next</h2>
          <ul className="space-y-1">
            {queue.slice(0, 12).map((track, i) => (
              <li key={`${track.videoId}-${i}`}>
                <button
                  type="button"
                  onClick={() => selectTrack(track, queue)}
                  className={`flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-left text-sm transition-colors hover:bg-muted/40 ${
                    i === currentIndex ? "border-primary bg-primary/5" : "bg-card/40"
                  }`}
                >
                  <span className="w-5 shrink-0 text-xs text-muted-foreground">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate">{track.title}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}