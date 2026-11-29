"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { toast } from "sonner";

import { recordHistory } from "@/lib/music/api-client";
import { isYtEventsSuppressed } from "@/lib/player/engine-sync";
import {
  engineLoadedVideoId,
  onPlayerApiReady,
} from "@/lib/player/immediate-playback";
import { handleVisibilityChange } from "@/lib/player/background-playback";
import { nudgeBackgroundPlayback } from "@/lib/player/background-resume";
import { consumeUserPause } from "@/lib/player/pause-intent";
import { playerController } from "@/lib/player/player-controller";
import {
  loadYouTubeIframeApi,
  mapYtStateToPlayerState,
  YT_PLAYER_STATE,
  type YTPlayer,
} from "@/lib/player/youtube-types";
import { usePlayerStore } from "@/store/player-store";

let playerInitPromise: Promise<void> | null = null;
const suppressYtEventsRef = { current: false };
let consecutivePlayErrors = 0;

const VIDEO_SLOT_ID = "music-video-slot";

function ensureYouTubePlayer(container: HTMLElement): Promise<void> {
  if (playerInitPromise) return playerInitPromise;

  playerInitPromise = (async () => {
    await loadYouTubeIframeApi();
    if (!window.YT) return;
    if (playerController.isReady()) return;

    new window.YT.Player(container, {
      height: "100%",
      width: "100%",
      playerVars: {
        autoplay: 0,
        controls: 0,
        disablekb: 1,
        fs: 1,
        modestbranding: 1,
        rel: 0,
        playsinline: 1,
        enablejsapi: 1,
        ...(typeof window !== "undefined"
          ? { origin: window.location.origin }
          : {}),
      },
      events: {
        onReady: (event: { target: YTPlayer }) => {
          playerController.setInstance(event.target);
          usePlayerStore.getState().setReady(true);

          const store = usePlayerStore.getState();
          event.target.setVolume(store.volume);
          if (store.muted) event.target.mute();
          onPlayerApiReady();
        },
        onError: () => {
          consecutivePlayErrors += 1;
          if (consecutivePlayErrors <= 5) {
            toast.message("Skipping unavailable track…");
            usePlayerStore.getState().next();
          } else {
            toast.error(
              "Several tracks could not play. Try another search or save tracks to your library.",
            );
            usePlayerStore.getState().pause();
          }
        },
        onStateChange: (event: { data: number }) => {
          if (suppressYtEventsRef.current || isYtEventsSuppressed()) return;

          const mapped = mapYtStateToPlayerState(event.data);
          usePlayerStore.getState().setPlayerState(mapped);

          if (event.data === YT_PLAYER_STATE.ENDED) {
            consecutivePlayErrors = 0;
            const { autoplayRelated } = usePlayerStore.getState();
            if (autoplayRelated) usePlayerStore.getState().next();
            else usePlayerStore.getState().pause();
            return;
          }

          if (event.data === YT_PLAYER_STATE.PLAYING) {
            consecutivePlayErrors = 0;
          }

          const store = usePlayerStore.getState();

          if (event.data === YT_PLAYER_STATE.PLAYING && !store.isPlaying) {
            usePlayerStore.setState({ isPlaying: true });
          }

          if (event.data === YT_PLAYER_STATE.PAUSED && store.isPlaying) {
            if (consumeUserPause()) {
              usePlayerStore.setState({ isPlaying: false });
              return;
            }

            suppressYtEventsRef.current = true;
            nudgeBackgroundPlayback();
            window.setTimeout(() => {
              suppressYtEventsRef.current = false;
            }, 200);
          }
        },
      },
    });
  })();

  return playerInitPromise;
}

function layoutPlayerShell(shell: HTMLDivElement, showVideo: boolean) {
  if (!showVideo) {
    shell.style.cssText =
      "position:fixed;left:-9999px;top:0;width:4px;height:4px;opacity:0;pointer-events:none;z-index:0;overflow:hidden;";
    return;
  }

  const slot = document.getElementById(VIDEO_SLOT_ID);
  if (!slot) {
    shell.style.cssText =
      "position:fixed;left:50%;top:5.5rem;width:min(calc(100vw - 2rem), 32rem);height:auto;aspect-ratio:16/9;transform:translateX(-50%);opacity:1;pointer-events:auto;z-index:35;border-radius:1.5rem;overflow:hidden;box-shadow:0 20px 40px rgba(0,0,0,0.45);";
    return;
  }

  const r = slot.getBoundingClientRect();
  shell.style.cssText = [
    "position:fixed",
    `left:${r.left}px`,
    `top:${r.top}px`,
    `width:${r.width}px`,
    `height:${r.height}px`,
    "opacity:1",
    "pointer-events:auto",
    "z-index:35",
    "border-radius:1.5rem",
    "overflow:hidden",
    "transition:opacity 0.28s ease, transform 0.28s ease",
    "box-shadow:0 20px 40px rgba(0,0,0,0.45)",
  ].join(";");
}

export function HiddenYouTubePlayer() {
  const pathname = usePathname();
  const mountRef = useRef<HTMLDivElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const loadedVideoIdRef = useRef<string | null>(null);
  const lastRecordedRef = useRef<string | null>(null);
  const prevIsPlayingRef = useRef<boolean | null>(null);
  const initStartedRef = useRef(false);

  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const isReady = usePlayerStore((s) => s.isReady);
  const volume = usePlayerStore((s) => s.volume);
  const muted = usePlayerStore((s) => s.muted);
  const musicViewMode = usePlayerStore((s) => s.musicViewMode);

  const setCurrentTime = usePlayerStore((s) => s.setCurrentTime);

  const onNowPlaying = pathname.startsWith("/music/now-playing");
  const showVideo = onNowPlaying && musicViewMode === "video";

  useEffect(() => {
    const container = mountRef.current;
    if (!container || initStartedRef.current) return;

    initStartedRef.current = true;
    ensureYouTubePlayer(container).catch(() => {
      initStartedRef.current = false;
      playerInitPromise = null;
    });
  }, []);

  useEffect(() => {
    const shell = shellRef.current;
    if (!shell) return;

    const apply = () => layoutPlayerShell(shell, showVideo);

    apply();
    const slot = document.getElementById(VIDEO_SLOT_ID);
    const ro = slot ? new ResizeObserver(apply) : null;
    if (slot && ro) ro.observe(slot);
    window.addEventListener("resize", apply);
    window.addEventListener("scroll", apply, { passive: true });

    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", apply);
      window.removeEventListener("scroll", apply);
    };
  }, [showVideo, pathname]);

  useEffect(() => {
    if (!isReady || !currentTrack) return;

    const videoId = currentTrack.videoId;
    const { lastKnownTime, isPlaying: shouldPlay } = usePlayerStore.getState();

    if (loadedVideoIdRef.current === videoId || engineLoadedVideoId.current === videoId) {
      if (shouldPlay && playerController.isReady()) {
        playerController.play();
      }
      loadedVideoIdRef.current = videoId;
      return;
    }

    loadedVideoIdRef.current = videoId;
    engineLoadedVideoId.current = videoId;
    lastRecordedRef.current = null;
    prevIsPlayingRef.current = null;
    const startAt = lastKnownTime > 0 ? lastKnownTime : 0;

    suppressYtEventsRef.current = true;

    if (shouldPlay) {
      playerController.loadVideo(videoId, startAt);
      playerController.play();
    } else {
      playerController.cueVideo(videoId, startAt);
      setCurrentTime(startAt);
    }

    window.setTimeout(() => {
      suppressYtEventsRef.current = false;
    }, 80);
  }, [currentTrack, isReady, setCurrentTime]);

  useEffect(() => {
    if (!isReady || !currentTrack) return;
    if (loadedVideoIdRef.current !== currentTrack.videoId) return;
    if (prevIsPlayingRef.current === isPlaying) return;

    prevIsPlayingRef.current = isPlaying;
    suppressYtEventsRef.current = true;

    if (isPlaying) {
      playerController.play();
    } else {
      playerController.pause();
    }

    window.setTimeout(() => {
      suppressYtEventsRef.current = false;
    }, 60);
  }, [currentTrack?.videoId, isPlaying, isReady]);

  useEffect(() => {
    if (!isReady) return;

    if (muted || volume === 0) {
      playerController.mute();
    } else {
      playerController.unMute();
      playerController.setVolume(volume);
    }
  }, [isReady, muted, volume]);

  useEffect(() => {
    if (!isReady) return;

    const interval = window.setInterval(() => {
      if (!playerController.isReady()) return;

      const duration = playerController.getDuration();
      const time = playerController.getCurrentTime();
      const store = usePlayerStore.getState();

      if (duration > 0) store.setDuration(duration);
      if (Number.isFinite(time) && time >= 0) {
        store.setCurrentTime(time);
        store.setLastKnownTime(time);
      }
    }, 250);

    return () => window.clearInterval(interval);
  }, [isReady]);

  useEffect(() => {
    if (!currentTrack || !isPlaying) return;
    if (lastRecordedRef.current === currentTrack.videoId) return;

    lastRecordedRef.current = currentTrack.videoId;
    recordHistory({ track: currentTrack }).catch(() => undefined);
  }, [currentTrack, isPlaying]);

  useEffect(() => {
    function onVis() {
      handleVisibilityChange();
    }
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  return (
    <div ref={shellRef} className="bg-black">
      <div ref={mountRef} className="h-full w-full [&_iframe]:!h-full [&_iframe]:!w-full" />
    </div>
  );
}