"use client";

import { useEffect } from "react";

import {
  holdMediaSession,
  persistMediaSessionSnapshot,
} from "@/lib/media-session";
import { startAudioKeepalive, stopAudioKeepalive } from "@/lib/player/audio-keepalive";
import { nudgeBackgroundPlayback, resetStalledTicks } from "@/lib/player/background-resume";
import { isBackgroundAudioBridgeActive } from "@/lib/player/background-audio-bridge";
import {
  onDocumentVisibilityChange,
  subscribeBackgroundBridgeTrackChanges,
} from "@/lib/player/visibility-playback";
import { usePlayerStore } from "@/store/player-store";

export function useBackgroundGuard() {
  useEffect(() => {
    let nudgeTimer: number | null = null;

    function clearNudge() {
      if (nudgeTimer == null) return;
      window.clearInterval(nudgeTimer);
      nudgeTimer = null;
    }

    function startNudge(intervalMs: number) {
      clearNudge();
      nudgeTimer = window.setInterval(() => {
        const { isPlaying, currentTrack, duration, currentTime } =
          usePlayerStore.getState();
        if (!isPlaying || !currentTrack) return;

        if (
          document.visibilityState === "hidden" &&
          !isBackgroundAudioBridgeActive()
        ) {
          nudgeBackgroundPlayback();
        }

        if (isPlaying) {
          persistMediaSessionSnapshot(currentTrack, true, duration, currentTime);
        }
      }, intervalMs);
    }

    function onPlaybackStarted() {
      const { currentTrack } = usePlayerStore.getState();
      if (!currentTrack) return;

      resetStalledTicks();
      holdMediaSession(currentTrack);
      startAudioKeepalive();
    }

    function onPlaybackStopped() {
      stopAudioKeepalive();
      clearNudge();
      resetStalledTicks();
    }

    function onLifecycle() {
      onDocumentVisibilityChange();

      const { isPlaying, currentTrack } = usePlayerStore.getState();
      if (!isPlaying || !currentTrack) {
        onPlaybackStopped();
        return;
      }

      const hidden = document.visibilityState === "hidden";
      startNudge(hidden ? 900 : 600);
    }

    const unsubscribe = usePlayerStore.subscribe((state, prev) => {
      if (state.isPlaying && state.currentTrack && !prev.isPlaying) {
        onPlaybackStarted();
      }

      if (!state.isPlaying && prev.isPlaying) {
        onPlaybackStopped();
      }
    });

    const unsubscribeBridge = subscribeBackgroundBridgeTrackChanges();

    document.addEventListener("visibilitychange", onLifecycle);
    window.addEventListener("pagehide", onLifecycle);
    window.addEventListener("pageshow", onLifecycle);

    const initial = usePlayerStore.getState();
    if (initial.isPlaying && initial.currentTrack) {
      onPlaybackStarted();
      startNudge(document.visibilityState === "hidden" ? 900 : 600);
    }

    return () => {
      unsubscribe();
      unsubscribeBridge();
      document.removeEventListener("visibilitychange", onLifecycle);
      window.removeEventListener("pagehide", onLifecycle);
      window.removeEventListener("pageshow", onLifecycle);
      onPlaybackStopped();
    };
  }, []);
}