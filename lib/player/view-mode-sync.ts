"use client";

import { setSuppressYtEvents } from "@/lib/player/engine-sync";
import { playerController } from "@/lib/player/player-controller";
import { YT_PLAYER_STATE } from "@/lib/player/youtube-types";
import { usePlayerStore } from "@/store/player-store";

const DRIFT_S = 1.25;

function readSafeTime() {
  const t = playerController.getCurrentTime();
  if (Number.isFinite(t) && t >= 0) return t;
  return usePlayerStore.getState().lastKnownTime;
}

function isYtActivelyPlaying() {
  const st = playerController.getPlayerState();
  return st === YT_PLAYER_STATE.PLAYING || st === YT_PLAYER_STATE.BUFFERING;
}

/** Pull engine time into the store without restarting playback. */
export function syncPlaybackClock() {
  if (!playerController.isReady()) return;
  const safe = readSafeTime();
  usePlayerStore.setState({ currentTime: safe, lastKnownTime: safe });
}

/**
 * Song ↔ Video uses one YT instance — only reposition the shell.
 * Avoid seek/play unless store and engine are noticeably out of sync.
 */
export function preservePlaybackPosition() {
  if (!playerController.isReady()) return;

  const store = usePlayerStore.getState();
  const safe = readSafeTime();
  const wasPlaying = store.isPlaying;
  const drift = Math.abs(safe - store.currentTime);

  usePlayerStore.setState({
    currentTime: safe,
    lastKnownTime: safe,
  });

  if (drift > DRIFT_S) {
    setSuppressYtEvents(280);
    playerController.seekTo(safe);
  }

  if (wasPlaying && !isYtActivelyPlaying()) {
    setSuppressYtEvents(350);
    playerController.play();
  }
}

/** Call after the video slot has laid out (shell moved on-screen). */
export function afterViewModeShellLayout() {
  syncPlaybackClock();
  const wasPlaying = usePlayerStore.getState().isPlaying;
  if (!wasPlaying || !playerController.isReady()) return;

  if (!isYtActivelyPlaying()) {
    setSuppressYtEvents(400);
    playerController.play();
  }
}