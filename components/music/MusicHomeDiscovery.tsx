"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { MusicHomeHeader } from "@/components/music/MusicHomeHeader";
import { MusicHomeDiscoverySkeletons } from "@/components/music/MusicSectionSkeletons";
import { MusicOnboarding } from "@/components/music/MusicOnboarding";
import { MusicSection } from "@/components/music/MusicSection";
import { MusicTrackCard } from "@/components/music/MusicTrackCard";
import { MusicTrackRow } from "@/components/music/MusicTrackRow";
import { ShufflePlayButton } from "@/components/music/ShufflePlayButton";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  getDiscoveries,
  getFavorites,
  getHistory,
  getPlaylists,
  getRecommendations,
} from "@/lib/music/api-client";
import { buildHomePlaybackQueue } from "@/lib/music/playback-queue";
import { getRecommendationLimit, useNetworkTier } from "@/lib/music/use-network-tier";
import { usePlayerStore } from "@/store/player-store";
import type { MusicTrack, PlaylistSummary, RecommendationItem } from "@/types/music";

export function MusicHomeDiscovery() {
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const networkTier = useNetworkTier();
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [degraded, setDegraded] = useState(false);
  const [recent, setRecent] = useState<MusicTrack[]>([]);
  const [mostPlayed, setMostPlayed] = useState<Array<MusicTrack & { playCount?: number }>>(
    [],
  );
  const [favorites, setFavorites] = useState<MusicTrack[]>([]);
  const [playlists, setPlaylists] = useState<PlaylistSummary[]>([]);
  const [recommendations, setRecommendations] = useState<RecommendationItem[]>([]);
  const [discoveries, setDiscoveries] = useState<MusicTrack[]>([]);
  const hasLoadedRef = useRef(false);

  const loadHome = useCallback(async (options?: { background?: boolean }) => {
    const background = options?.background ?? false;

    if (background) {
      setRefreshing(true);
    } else if (!hasLoadedRef.current) {
      setInitialLoading(true);
    }

    setError(null);
    setDegraded(false);

    const excludeVideoId = usePlayerStore.getState().currentTrack?.videoId;

    const results = await Promise.allSettled([
      getHistory({ sort: "recent", limit: 10 }),
      getHistory({ sort: "most-played", limit: 10 }),
      getFavorites(),
      getPlaylists(),
      getRecommendations({
        limit: getRecommendationLimit(networkTier),
        exclude: excludeVideoId,
        seedChannel: usePlayerStore.getState().currentTrack?.channelTitle,
        seedTitle: usePlayerStore.getState().currentTrack?.title,
      }),
      getDiscoveries(networkTier === "slow" ? 12 : 20),
    ]);

    let sawDegraded = false;
    let failedCount = 0;

    function readResult<T>(index: number, fallback: T): T {
      const result = results[index];
      if (result.status !== "fulfilled") {
        failedCount += 1;
        return fallback;
      }

      const value = result.value as unknown as T & { degraded?: boolean };
      if (value && typeof value === "object" && "degraded" in value && value.degraded) {
        sawDegraded = true;
      }

      return value;
    }

    const recentRes = readResult(0, { history: [] as Awaited<ReturnType<typeof getHistory>>["history"] });
    const mostRes = readResult(1, { history: [] as Awaited<ReturnType<typeof getHistory>>["history"] });
    const favRes = readResult(2, { favorites: [] as Awaited<ReturnType<typeof getFavorites>>["favorites"] });
    const playlistRes = readResult(3, { playlists: [] as Awaited<ReturnType<typeof getPlaylists>>["playlists"] });
    const recRes = readResult(4, { items: [] as Awaited<ReturnType<typeof getRecommendations>>["items"] });
    const discRes = readResult(5, { tracks: [] as Awaited<ReturnType<typeof getDiscoveries>>["tracks"], cached: true });

    setRecent(recentRes.history.map((item) => item.track));
    setMostPlayed(
      mostRes.history.map((item) => ({
        ...item.track,
        playCount: item.playCount,
      })),
    );
    setFavorites(favRes.favorites.map((item) => item.track));
    setPlaylists(playlistRes.playlists.slice(0, 6));
    setRecommendations(recRes.items);
    setDiscoveries(discRes.tracks);

    setDegraded(sawDegraded);
    if (failedCount > 0) {
      setError("Some library sections could not load. Database may be reconnecting — try Refresh.");
    }

    hasLoadedRef.current = true;
    setInitialLoading(false);
    setRefreshing(false);
  }, [networkTier]);

  useEffect(() => {
    void loadHome();
  }, [loadHome]);

  useEffect(() => {
    if (!hasLoadedRef.current) return;

    getRecommendations({
      limit: getRecommendationLimit(networkTier),
      exclude: currentTrack?.videoId,
      seedChannel: currentTrack?.channelTitle,
      seedTitle: currentTrack?.title,
    })
      .then((res) => setRecommendations(res.items))
      .catch(() => undefined);
  }, [
    currentTrack?.videoId,
    currentTrack?.channelTitle,
    currentTrack?.title,
    networkTier,
  ]);

  const hasLocalData =
    recent.length > 0 ||
    favorites.length > 0 ||
    playlists.length > 0 ||
    mostPlayed.length > 0;

  const continueTrack = currentTrack ?? recent[0] ?? null;
  const showContent = !initialLoading;

  function homeQueueFor(track: MusicTrack) {
    return buildHomePlaybackQueue(track, {
      recommendations: recommendations.map((r) => r.track),
      recent,
      favorites,
      discoveries,
    });
  }

  return (
    <div className="space-y-8">
      <MusicHomeHeader />
      <div className="flex justify-end">
        <Button
          variant="outline"
          size="sm"
          onClick={() => void loadHome({ background: true })}
          disabled={initialLoading || refreshing}
        >
          {refreshing ? "Refreshing…" : "Refresh"}
        </Button>
      </div>

      {initialLoading && <MusicHomeDiscoverySkeletons />}

      {degraded && showContent && (
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-900 dark:text-amber-100">
          Database connection was unstable. Showing available cached data where possible.
        </div>
      )}

      {error && showContent && (
        <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          {error}
        </div>
      )}

      {showContent && !hasLocalData && !error && <MusicOnboarding />}

      {showContent && continueTrack && (
        <MusicSection
          title="Continue listening"
          description="Resume your current session or last played track."
        >
          <MusicTrackCard
            track={continueTrack}
            queue={homeQueueFor(continueTrack)}
            savedTrackId={"id" in continueTrack ? continueTrack.id : undefined}
          />
        </MusicSection>
      )}

      {showContent && recommendations.length > 0 && (
        <MusicSection
          title="Quick picks"
          description="Based on what you're playing now and your library."
        >
          <div className="space-y-2">
            {recommendations.slice(0, 6).map((item) => (
              <MusicTrackCard
                key={item.track.videoId}
                track={item.track}
                queue={homeQueueFor(item.track)}
              />
            ))}
          </div>
        </MusicSection>
      )}

      {showContent && recent.length > 0 && (
        <MusicSection
          title="Recently played"
          action={<ShufflePlayButton tracks={recent} />}
        >
          <MusicTrackRow
            tracks={recent}
            queue={
              recent[0]
                ? homeQueueFor(recent[0])
                : continueTrack
                  ? homeQueueFor(continueTrack)
                  : recent
            }
          />
        </MusicSection>
      )}

      {showContent && mostPlayed.length > 0 && (
        <MusicSection
          title="Most played"
          description="Your top tracks by play count."
          action={<ShufflePlayButton tracks={mostPlayed} />}
        >
          <MusicTrackRow
            tracks={mostPlayed}
            queue={mostPlayed[0] ? homeQueueFor(mostPlayed[0]) : mostPlayed}
            getBadge={(track) => {
              const count = (track as MusicTrack & { playCount?: number }).playCount;
              return count ? `${count} plays` : undefined;
            }}
          />
        </MusicSection>
      )}

      {showContent && favorites.length > 0 && (
        <MusicSection
          title="Favorites"
          action={
            <div className="flex gap-2">
              <ShufflePlayButton tracks={favorites} />
              <Button asChild variant="ghost" size="sm">
                <Link href="/music/favorites">View all</Link>
              </Button>
            </div>
          }
        >
          <MusicTrackRow
            tracks={favorites.slice(0, 10)}
            queue={favorites.length > 0 ? homeQueueFor(favorites[0]) : favorites}
          />
        </MusicSection>
      )}

      {showContent && playlists.length > 0 && (
        <MusicSection
          title="Your playlists"
          action={
            <Button asChild variant="ghost" size="sm">
              <Link href="/music/playlists">View all</Link>
            </Button>
          }
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {playlists.map((playlist) => (
              <Card key={playlist.id} className="bg-card/50">
                <CardContent className="p-4">
                  <Link href={`/music/playlists/${playlist.id}`} className="block">
                    <p className="font-medium">{playlist.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {playlist.trackCount} tracks
                    </p>
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        </MusicSection>
      )}

      {showContent && recommendations.length > 0 && (
        <MusicSection
          title="Recommended for you"
          description="Personal picks from your library and cached discoveries."
          action={<ShufflePlayButton tracks={recommendations.map((item) => item.track)} label="Shuffle picks" />}
        >
          <MusicTrackRow
            tracks={recommendations.map((item) => item.track)}
            queue={
              recommendations.length > 0
                ? homeQueueFor(recommendations[0].track)
                : recommendations.map((item) => item.track)
            }
            getReason={(track) =>
              recommendations.find((item) => item.track.videoId === track.videoId)?.reason
            }
          />
        </MusicSection>
      )}

      {showContent && discoveries.length > 0 && (
        <MusicSection
          title="Cached discoveries"
          description="Tracks from previous searches — no new YouTube API calls."
        >
          <MusicTrackRow tracks={discoveries} queue={discoveries} />
        </MusicSection>
      )}
    </div>
  );
}
