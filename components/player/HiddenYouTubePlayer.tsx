"use client";

import { useEffect, useRef } from "react";

import { toast } from "sonner";

import { recordHistory } from "@/lib/music/api-client";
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

function ensureYouTubePlayer(container: HTMLElement): Promise<void> {
  if (playerInitPromise) return playerInitPromise;

  playerInitPromise = (async () => {
    await loadYouTubeIframeApi();
    if (!window.YT) return;
    if (playerController.isReady()) return;

    new window.YT.Player(container, {
      height: "1",
      width: "1",
      playerVars: {
        autoplay: 0,
        controls: 0,
        disablekb: 1,
        fs: 0,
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
        },
        onError: () => {
          consecutivePlayErrors += 1;
          if (consecutivePlayErrors <= 5) {
            toast.message("Skipping unavailable track…");
            usePlayerStore.getState().next();
          } else {
            toast.error("Several tracks could not play. Try another search or save tracks to your library.");
            usePlayerStore.getState().pause();
          }
        },
        onStateChange: (event: { data: number }) => {
          if (suppressYtEventsRef.current) return;

          const mapped = mapYtStateToPlayerState(event.data);
          usePlayerStore.getState().setPlayerState(mapped);

          if (event.data === YT_PLAYER_STATE.ENDED) {
            consecutivePlayErrors = 0;
            usePlayerStore.getState().next();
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

            // OS suspend — keep playing intent and nudge the iframe.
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

export function HiddenYouTubePlayer() {
  const mountRef = useRef<HTMLDivElement>(null);
  const loadedVideoIdRef = useRef<string | null>(null);
  const lastRecordedRef = useRef<string | null>(null);
  const prevIsPlayingRef = useRef<boolean | null>(null);
  const initStartedRef = useRef(false);

  const currentTrack = usePlayerStore((s) => s.currentTrack);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const isReady = usePlayerStore((s) => s.isReady);
  const volume = usePlayerStore((s) => s.volume);
  const muted = usePlayerStore((s) => s.muted);

  const setCurrentTime = usePlayerStore((s) => s.setCurrentTime);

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
    if (!isReady || !currentTrack) return;

    const videoId = currentTrack.videoId;
    if (loadedVideoIdRef.current === videoId) return;

    loadedVideoIdRef.current = videoId;
    lastRecordedRef.current = null;
    prevIsPlayingRef.current = null;

    const { lastKnownTime, isPlaying: shouldPlay } = usePlayerStore.getState();
    const startAt = lastKnownTime > 0 ? lastKnownTime : 0;

    suppressYtEventsRef.current = true;

    if (shouldPlay) {
      playerController.loadVideo(videoId, startAt);
    } else {
      playerController.cueVideo(videoId, startAt);
      setCurrentTime(startAt);
    }

    window.setTimeout(() => {
      suppressYtEventsRef.current = false;
    }, 300);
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
    }, 150);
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
    }, 500);

    return () => window.clearInterval(interval);
  }, [isReady]);

  useEffect(() => {
    if (!currentTrack || !isPlaying) return;
    if (lastRecordedRef.current === currentTrack.videoId) return;

    lastRecordedRef.current = currentTrack.videoId;
    recordHistory({ track: currentTrack }).catch(() => undefined);
  }, [currentTrack, isPlaying]);

  return (
    <div
      className="pointer-events-none fixed bottom-0 left-0 z-0 h-px w-px overflow-hidden opacity-[0.01]"
      aria-hidden
    >
      <div ref={mountRef} className="h-px w-px" />
    </div>
  );
}
