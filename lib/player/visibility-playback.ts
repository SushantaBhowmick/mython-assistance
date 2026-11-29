"use client";

import {
  persistMediaSessionSnapshot,
  updateMediaSessionPlaybackState,
} from "@/lib/media-session";
import { startAudioKeepalive } from "@/lib/player/audio-keepalive";
import {
  isBackgroundAudioBridgeActive,
  startBackgroundAudioBridge,
  stopBackgroundAudioBridge,
  syncBackgroundBridgeForTrackChange,
} from "@/lib/player/background-audio-bridge";
import { nudgeBackgroundPlayback } from "@/lib/player/background-resume";
import { setSuppressYtEvents } from "@/lib/player/engine-sync";
import { playerController } from "@/lib/player/player-controller";
import { YT_PLAYER_STATE } from "@/lib/player/youtube-types";
import { isUserPauseGuarded } from "@/lib/player/pause-intent";
import { usePlayerStore } from "@/store/player-store";

let lastVisibleNudge = 0;

function snapshotMediaSession() {
  const { currentTrack, isPlaying, duration, currentTime } =
    usePlayerStore.getState();
  if (!currentTrack) return;
  persistMediaSessionSnapshot(currentTrack, isPlaying, duration, currentTime);
  updateMediaSessionPlaybackState(isPlaying);
}

/** Single visibility handler — no full iframe reload on tab switch. */
export function onDocumentVisibilityChange() {
  const { currentTrack, isPlaying, isReady } = usePlayerStore.getState();
  if (!currentTrack || !isReady) return;

  if (document.visibilityState === "hidden") {
    if (!isPlaying) return;
    snapshotMediaSession();
    startAudioKeepalive();
    void startBackgroundAudioBridge().then((bridged) => {
      if (!bridged) nudgeBackgroundPlayback();
    });
    return;
  }

  if (isBackgroundAudioBridgeActive()) {
    stopBackgroundAudioBridge();
    return;
  }

  if (!isPlaying || isUserPauseGuarded()) return;

  const now = Date.now();
  if (now - lastVisibleNudge < 400) return;
  lastVisibleNudge = now;

  if (!playerController.isReady()) return;

  const state = playerController.getPlayerState();
  if (
    state !== YT_PLAYER_STATE.PLAYING &&
    state !== YT_PLAYER_STATE.BUFFERING
  ) {
    setSuppressYtEvents(300);
    playerController.play();
  }
}

export function subscribeBackgroundBridgeTrackChanges() {
  return usePlayerStore.subscribe((state, prev) => {
    if (!isBackgroundAudioBridgeActive()) return;
    if (state.currentTrack?.videoId === prev.currentTrack?.videoId) return;
    if (document.visibilityState !== "hidden") return;
    void syncBackgroundBridgeForTrackChange();
  });
}